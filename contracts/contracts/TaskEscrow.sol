// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IIdentityRegistry} from "./interfaces/IIdentityRegistry.sol";
import {IReputationRegistry} from "./interfaces/IReputationRegistry.sol";
import {IValidationRegistry} from "./interfaces/IValidationRegistry.sol";

/// @title TaskEscrow - pay ERC-8004 agents only for validated work
contract TaskEscrow is AccessControl, ReentrancyGuard {
    using SafeERC20 for IERC20;

    bytes32 public constant RELAYER_ROLE = keccak256("RELAYER_ROLE");

    enum Status {
        None,
        Funded,
        Submitted,
        Released,
        Refunded
    }

    struct Task {
        address client;
        address validator;
        uint256 agentId;
        uint96 amount; // USDC, 6 decimals
        uint64 deadline; // work must be submitted before this
        uint8 passScore; // 1..100
        Status status;
        bytes32 specHash;
        bytes32 requestHash; // ERC-8004 validation request hash
        string specURI;
        string resultURI;
    }

    IERC20 public immutable usdc;
    IIdentityRegistry public immutable identity;
    IReputationRegistry public immutable reputation;
    IValidationRegistry public immutable validation;
    uint64 public immutable validationGrace; // extra time for the validator after deadline

    uint256 public nextTaskId = 1;
    uint256 public totalLocked;

    mapping(uint256 => Task) internal _tasks;
    mapping(bytes32 => bool) public usedPaymentRefs;

    event TaskFunded(
        uint256 indexed taskId,
        address indexed client,
        uint256 indexed agentId,
        address validator,
        uint256 amount,
        uint64 deadline,
        uint8 passScore,
        string specURI,
        bytes32 specHash,
        bool viaX402
    );

    event WorkSubmitted(
        uint256 indexed taskId,
        uint256 indexed agentId,
        string resultURI,
        bytes32 requestHash
    );

    event Settled(
        uint256 indexed taskId,
        uint256 indexed agentId,
        uint8 score,
        bool passed,
        address paidTo,
        uint256 amount
    );

    event Expired(
        uint256 indexed taskId,
        address indexed refundedTo,
        uint256 amount
    );

    event FeedbackFailed(uint256 indexed taskId);

    error BadParams();
    error WrongStatus();
    error NotAgent();
    error TooLate();
    error NotValidated();
    error Mismatch();
    error Unbacked();
    error RefUsed();
    error NotExpired();

    constructor(
        address usdc_,
        address identity_,
        address reputation_,
        address validation_,
        uint64 validationGrace_,
        address admin,
        address relayer
    ) {
        if (
            usdc_ == address(0) ||
            identity_ == address(0) ||
            reputation_ == address(0) ||
            validation_ == address(0) ||
            admin == address(0)
        ) {
            revert BadParams();
        }

        usdc = IERC20(usdc_);
        identity = IIdentityRegistry(identity_);
        reputation = IReputationRegistry(reputation_);
        validation = IValidationRegistry(validation_);
        validationGrace = validationGrace_;

        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        if (relayer != address(0)) {
            _grantRole(RELAYER_ROLE, relayer);
        }
    }

    // --- Path A: client pays directly from a wallet (approve + createTask) ---
    function createTask(
        uint256 agentId,
        address validator,
        uint96 amount,
        uint64 deadline,
        uint8 passScore,
        string calldata specURI,
        bytes32 specHash
    ) external nonReentrant returns (uint256 id) {
        usdc.safeTransferFrom(msg.sender, address(this), amount);
        id = _open(
            msg.sender,
            agentId,
            validator,
            amount,
            deadline,
            passScore,
            specURI,
            specHash,
            false
        );
    }

    // --- Path B: client paid via x402 with payTo = this contract; relayer attributes it ---
    function openTaskFromX402(
        address payer,
        uint256 agentId,
        address validator,
        uint96 amount,
        uint64 deadline,
        uint8 passScore,
        string calldata specURI,
        bytes32 specHash,
        bytes32 paymentRef
    ) external onlyRole(RELAYER_ROLE) nonReentrant returns (uint256 id) {
        if (usedPaymentRefs[paymentRef]) revert RefUsed();
        usedPaymentRefs[paymentRef] = true;
        if (usdc.balanceOf(address(this)) < totalLocked + amount) revert Unbacked();

        id = _open(
            payer,
            agentId,
            validator,
            amount,
            deadline,
            passScore,
            specURI,
            specHash,
            true
        );
    }

    function _open(
        address client,
        uint256 agentId,
        address validator,
        uint96 amount,
        uint64 deadline,
        uint8 passScore,
        string calldata specURI,
        bytes32 specHash,
        bool viaX402
    ) internal returns (uint256 id) {
        if (
            amount == 0 ||
            validator == address(0) ||
            passScore == 0 ||
            passScore > 100 ||
            deadline <= block.timestamp
        ) {
            revert BadParams();
        }

        identity.ownerOf(agentId); // reverts if the agent does not exist

        id = nextTaskId++;
        Task storage t = _tasks[id];
        t.client = client;
        t.validator = validator;
        t.agentId = agentId;
        t.amount = amount;
        t.deadline = deadline;
        t.passScore = passScore;
        t.status = Status.Funded;
        t.specURI = specURI;
        t.specHash = specHash;

        totalLocked += amount;

        emit TaskFunded(
            id,
            client,
            agentId,
            validator,
            amount,
            deadline,
            passScore,
            specURI,
            specHash,
            viaX402
        );
    }

    /// Worker calls this AFTER it has called validationRequest() on the Validation Registry.
    function submitWork(
        uint256 id,
        string calldata resultURI,
        bytes32 requestHash
    ) external {
        Task storage t = _tasks[id];
        if (t.status != Status.Funded) revert WrongStatus();
        if (block.timestamp > t.deadline) revert TooLate();

        address agentWallet = address(0);
        try identity.getAgentWallet(t.agentId) returns (address w) {
            agentWallet = w;
        } catch {}

        if (
            msg.sender != identity.ownerOf(t.agentId) &&
            (agentWallet == address(0) || msg.sender != agentWallet)
        ) {
            revert NotAgent();
        }

        t.resultURI = resultURI;
        t.requestHash = requestHash;
        t.status = Status.Submitted;

        emit WorkSubmitted(id, t.agentId, resultURI, requestHash);
    }

    /// Anyone can settle once the named validator has responded.
    function settle(uint256 id) external nonReentrant {
        Task storage t = _tasks[id];
        if (t.status != Status.Submitted) revert WrongStatus();

        (
            address v,
            uint256 aId,
            uint8 score,
            bytes32 responseHash,
            ,
            
        ) = validation.getValidationStatus(t.requestHash);

        if (responseHash == bytes32(0)) revert NotValidated();
        if (v != t.validator || aId != t.agentId) revert Mismatch();

        bool passed = score >= t.passScore;
        uint256 amount = t.amount;
        totalLocked -= amount;

        address to = passed ? _payee(t.agentId) : t.client;
        t.status = passed ? Status.Released : Status.Refunded;

        usdc.safeTransfer(to, amount);

        try
            reputation.giveFeedback(
                t.agentId,
                int128(uint128(uint256(score))),
                0,
                "vouch",
                passed ? "pass" : "fail",
                "",
                t.resultURI,
                t.requestHash
            )
        {} catch {
            emit FeedbackFailed(id);
        }

        emit Settled(id, t.agentId, score, passed, to, amount);
    }

    /// Refund if the agent never submitted, or the validator never answered in time.
    function refundExpired(uint256 id) external nonReentrant {
        Task storage t = _tasks[id];
        if (t.status != Status.Funded && t.status != Status.Submitted) {
            revert WrongStatus();
        }
        if (block.timestamp <= uint256(t.deadline) + validationGrace) {
            revert NotExpired();
        }

        uint256 amount = t.amount;
        totalLocked -= amount;
        t.status = Status.Refunded;

        usdc.safeTransfer(t.client, amount);

        emit Expired(id, t.client, amount);
    }

    function getTask(uint256 id) external view returns (Task memory) {
        return _tasks[id];
    }

    function _payee(uint256 agentId) internal view returns (address w) {
        try identity.getAgentWallet(agentId) returns (address wallet) {
            w = wallet;
        } catch {}
        if (w == address(0)) {
            w = identity.ownerOf(agentId);
        }
    }
}

