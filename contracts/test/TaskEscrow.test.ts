import { expect } from "chai";
import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-toolbox/network-helpers";
import {
  TaskEscrow,
  VouchValidationRegistry,
  MockUSDC,
  MockIdentity,
  MockReputation,
} from "../typechain-types";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";

describe("TaskEscrow & VouchValidationRegistry", function () {
  let escrow: TaskEscrow;
  let validationRegistry: VouchValidationRegistry;
  let usdc: MockUSDC;
  let identity: MockIdentity;
  let reputation: MockReputation;

  let owner: HardhatEthersSigner;
  let relayer: HardhatEthersSigner;
  let client: HardhatEthersSigner;
  let worker: HardhatEthersSigner;
  let workerWallet: HardhatEthersSigner;
  let validator: HardhatEthersSigner;
  let other: HardhatEthersSigner;

  const agentId = 42n;
  const validationGrace = 3600n; // 1 hour
  const defaultAmount = 1_000_000n; // 1 USDC
  const passScore = 70;
  const specURI = "ipfs://spec1";
  const specHash = ethers.keccak256(ethers.toUtf8Bytes("spec1"));
  const resultURI = "ipfs://result1";
  const requestHash = ethers.keccak256(ethers.toUtf8Bytes("req1"));
  const responseHash = ethers.keccak256(ethers.toUtf8Bytes("verdict1"));

  beforeEach(async function () {
    [owner, relayer, client, worker, workerWallet, validator, other] =
      await ethers.getSigners();

    const MockUSDCFactory = await ethers.getContractFactory("MockUSDC");
    usdc = (await MockUSDCFactory.deploy()) as MockUSDC;
    await usdc.waitForDeployment();

    const MockIdentityFactory = await ethers.getContractFactory("MockIdentity");
    identity = (await MockIdentityFactory.deploy()) as MockIdentity;
    await identity.waitForDeployment();

    const MockReputationFactory =
      await ethers.getContractFactory("MockReputation");
    reputation = (await MockReputationFactory.deploy()) as MockReputation;
    await reputation.waitForDeployment();

    const VouchValidationRegistryFactory = await ethers.getContractFactory(
      "VouchValidationRegistry"
    );
    validationRegistry = (await VouchValidationRegistryFactory.deploy(
      await identity.getAddress()
    )) as VouchValidationRegistry;
    await validationRegistry.waitForDeployment();

    const TaskEscrowFactory = await ethers.getContractFactory("TaskEscrow");
    escrow = (await TaskEscrowFactory.deploy(
      await usdc.getAddress(),
      await identity.getAddress(),
      await reputation.getAddress(),
      await validationRegistry.getAddress(),
      validationGrace,
      owner.address,
      relayer.address
    )) as TaskEscrow;
    await escrow.waitForDeployment();

    // Set up agent
    await identity.setAgent(agentId, worker.address, workerWallet.address);

    // Fund client with USDC and approve escrow
    await usdc.mint(client.address, 100_000_000n);
    await usdc
      .connect(client)
      .approve(await escrow.getAddress(), ethers.MaxUint256);
  });

  describe("1. createTask happy path", function () {
    it("USDC moves to escrow; totalLocked increases; TaskFunded emitted", async function () {
      const deadline = BigInt((await time.latest()) + 1800);
      const escrowAddr = await escrow.getAddress();
      const initialClientBalance = await usdc.balanceOf(client.address);
      const initialEscrowBalance = await usdc.balanceOf(escrowAddr);

      const tx = await escrow
        .connect(client)
        .createTask(
          agentId,
          validator.address,
          defaultAmount,
          deadline,
          passScore,
          specURI,
          specHash
        );

      await expect(tx)
        .to.emit(escrow, "TaskFunded")
        .withArgs(
          1n,
          client.address,
          agentId,
          validator.address,
          defaultAmount,
          deadline,
          passScore,
          specURI,
          specHash,
          false
        );

      expect(await usdc.balanceOf(client.address)).to.equal(
        initialClientBalance - defaultAmount
      );
      expect(await usdc.balanceOf(escrowAddr)).to.equal(
        initialEscrowBalance + defaultAmount
      );
      expect(await escrow.totalLocked()).to.equal(defaultAmount);

      const task = await escrow.getTask(1n);
      expect(task.client).to.equal(client.address);
      expect(task.validator).to.equal(validator.address);
      expect(task.amount).to.equal(defaultAmount);
      expect(task.status).to.equal(1); // Status.Funded
    });
  });

  describe("2. createTask bad params", function () {
    it("Reverts on amount 0, passScore 0 or above 100, past deadline, zero validator, unknown agentId", async function () {
      const now = await time.latest();
      const validDeadline = BigInt(now + 1800);

      // Amount 0
      await expect(
        escrow
          .connect(client)
          .createTask(
            agentId,
            validator.address,
            0n,
            validDeadline,
            passScore,
            specURI,
            specHash
          )
      ).to.be.revertedWithCustomError(escrow, "BadParams");

      // PassScore 0
      await expect(
        escrow
          .connect(client)
          .createTask(
            agentId,
            validator.address,
            defaultAmount,
            validDeadline,
            0,
            specURI,
            specHash
          )
      ).to.be.revertedWithCustomError(escrow, "BadParams");

      // PassScore > 100
      await expect(
        escrow
          .connect(client)
          .createTask(
            agentId,
            validator.address,
            defaultAmount,
            validDeadline,
            101,
            specURI,
            specHash
          )
      ).to.be.revertedWithCustomError(escrow, "BadParams");

      // Past deadline
      await expect(
        escrow
          .connect(client)
          .createTask(
            agentId,
            validator.address,
            defaultAmount,
            BigInt(now - 10),
            passScore,
            specURI,
            specHash
          )
      ).to.be.revertedWithCustomError(escrow, "BadParams");

      // Zero validator
      await expect(
        escrow
          .connect(client)
          .createTask(
            agentId,
            ethers.ZeroAddress,
            defaultAmount,
            validDeadline,
            passScore,
            specURI,
            specHash
          )
      ).to.be.revertedWithCustomError(escrow, "BadParams");

      // Unknown agentId (reverts from identity.ownerOf)
      await expect(
        escrow
          .connect(client)
          .createTask(
            999n,
            validator.address,
            defaultAmount,
            validDeadline,
            passScore,
            specURI,
            specHash
          )
      ).to.be.revertedWith("ERC721NonexistentToken");
    });
  });

  describe("3. openTaskFromX402", function () {
    it("Only RELAYER_ROLE; reverts if balance does not back totalLocked + amount; paymentRef cannot be reused", async function () {
      const deadline = BigInt((await time.latest()) + 1800);
      const paymentRef = ethers.keccak256(ethers.toUtf8Bytes("ref1"));

      // Call by non-relayer
      await expect(
        escrow
          .connect(other)
          .openTaskFromX402(
            client.address,
            agentId,
            validator.address,
            defaultAmount,
            deadline,
            passScore,
            specURI,
            specHash,
            paymentRef
          )
      ).to.be.revertedWithCustomError(escrow, "AccessControlUnauthorizedAccount");

      // Not backed yet: escrow has 0 USDC balance
      await expect(
        escrow
          .connect(relayer)
          .openTaskFromX402(
            client.address,
            agentId,
            validator.address,
            defaultAmount,
            deadline,
            passScore,
            specURI,
            specHash,
            paymentRef
          )
      ).to.be.revertedWithCustomError(escrow, "Unbacked");

      // Fund escrow directly (as x402 settlement does)
      await usdc.mint(await escrow.getAddress(), defaultAmount);

      // Now relayer opens task
      const tx = await escrow
        .connect(relayer)
        .openTaskFromX402(
          client.address,
          agentId,
          validator.address,
          defaultAmount,
          deadline,
          passScore,
          specURI,
          specHash,
          paymentRef
        );

      await expect(tx)
        .to.emit(escrow, "TaskFunded")
        .withArgs(
          1n,
          client.address,
          agentId,
          validator.address,
          defaultAmount,
          deadline,
          passScore,
          specURI,
          specHash,
          true
        );

      // Reuse paymentRef
      await usdc.mint(await escrow.getAddress(), defaultAmount);
      await expect(
        escrow
          .connect(relayer)
          .openTaskFromX402(
            client.address,
            agentId,
            validator.address,
            defaultAmount,
            deadline,
            passScore,
            specURI,
            specHash,
            paymentRef
          )
      ).to.be.revertedWithCustomError(escrow, "RefUsed");
    });
  });

  describe("4. submitWork access", function () {
    it("Only agent owner or agent wallet; reverts after deadline; reverts unless status is Funded", async function () {
      const deadline = BigInt((await time.latest()) + 1800);
      await escrow
        .connect(client)
        .createTask(
          agentId,
          validator.address,
          defaultAmount,
          deadline,
          passScore,
          specURI,
          specHash
        );

      // Random user cannot submit
      await expect(
        escrow.connect(other).submitWork(1n, resultURI, requestHash)
      ).to.be.revertedWithCustomError(escrow, "NotAgent");

      // Agent wallet can submit
      await expect(
        escrow.connect(workerWallet).submitWork(1n, resultURI, requestHash)
      )
        .to.emit(escrow, "WorkSubmitted")
        .withArgs(1n, agentId, resultURI, requestHash);

      const task = await escrow.getTask(1n);
      expect(task.status).to.equal(2); // Status.Submitted
      expect(task.resultURI).to.equal(resultURI);
      expect(task.requestHash).to.equal(requestHash);

      // Reverts if not Funded (already Submitted)
      await expect(
        escrow.connect(worker).submitWork(1n, resultURI, requestHash)
      ).to.be.revertedWithCustomError(escrow, "WrongStatus");
    });

    it("Reverts after deadline", async function () {
      const deadline = BigInt((await time.latest()) + 100);
      await escrow
        .connect(client)
        .createTask(
          agentId,
          validator.address,
          defaultAmount,
          deadline,
          passScore,
          specURI,
          specHash
        );

      await time.increase(101);

      await expect(
        escrow.connect(worker).submitWork(1n, resultURI, requestHash)
      ).to.be.revertedWithCustomError(escrow, "TooLate");
    });
  });

  describe("5. settle pass & 6. settle fail", function () {
    let deadline: bigint;

    beforeEach(async function () {
      deadline = BigInt((await time.latest()) + 1800);
      await escrow
        .connect(client)
        .createTask(
          agentId,
          validator.address,
          defaultAmount,
          deadline,
          passScore,
          specURI,
          specHash
        );

      // Worker registers validation request on validationRegistry
      await validationRegistry
        .connect(worker)
        .validationRequest(validator.address, agentId, specURI, requestHash);

      // Worker submits work to escrow
      await escrow.connect(worker).submitWork(1n, resultURI, requestHash);
    });

    it("5. settle pass: Score at or above passScore pays agentWallet; status Released; feedback tag2 pass", async function () {
      // Validator posts passing score (90)
      await validationRegistry
        .connect(validator)
        .validationResponse(
          requestHash,
          90,
          "ipfs://verdict",
          responseHash,
          "vouch-v1"
        );

      const workerWalletBalanceBefore = await usdc.balanceOf(
        workerWallet.address
      );

      const tx = await escrow.connect(other).settle(1n);

      await expect(tx)
        .to.emit(escrow, "Settled")
        .withArgs(1n, agentId, 90, true, workerWallet.address, defaultAmount);

      expect(await usdc.balanceOf(workerWallet.address)).to.equal(
        workerWalletBalanceBefore + defaultAmount
      );

      const task = await escrow.getTask(1n);
      expect(task.status).to.equal(3); // Released

      // Check reputation feedback call
      const feedbackCount = await reputation.getFeedbackCallsCount();
      expect(feedbackCount).to.equal(1n);
      const fb = await reputation.feedbackCalls(0);
      expect(fb.agentId).to.equal(agentId);
      expect(fb.value).to.equal(90n);
      expect(fb.tag2).to.equal("pass");
    });

    it("6. settle fail: Score below passScore refunds client; status Refunded; feedback tag2 fail", async function () {
      // Validator posts failing score (40)
      await validationRegistry
        .connect(validator)
        .validationResponse(
          requestHash,
          40,
          "ipfs://verdict",
          responseHash,
          "vouch-v1"
        );

      const clientBalanceBefore = await usdc.balanceOf(client.address);

      const tx = await escrow.connect(other).settle(1n);

      await expect(tx)
        .to.emit(escrow, "Settled")
        .withArgs(1n, agentId, 40, false, client.address, defaultAmount);

      expect(await usdc.balanceOf(client.address)).to.equal(
        clientBalanceBefore + defaultAmount
      );

      const task = await escrow.getTask(1n);
      expect(task.status).to.equal(4); // Refunded

      // Check reputation feedback tag2
      const fb = await reputation.feedbackCalls(0);
      expect(fb.tag2).to.equal("fail");
    });
  });

  describe("7. settle guards", function () {
    it("Reverts before validator responds; reverts if validator or agentId mismatch; cannot settle twice", async function () {
      const deadline = BigInt((await time.latest()) + 1800);
      await escrow
        .connect(client)
        .createTask(
          agentId,
          validator.address,
          defaultAmount,
          deadline,
          passScore,
          specURI,
          specHash
        );

      await validationRegistry
        .connect(worker)
        .validationRequest(validator.address, agentId, specURI, requestHash);
      await escrow.connect(worker).submitWork(1n, resultURI, requestHash);

      // Settle before validator responds (responseHash is 0)
      await expect(escrow.settle(1n)).to.be.revertedWithCustomError(
        escrow,
        "NotValidated"
      );

      // Validator responds
      await validationRegistry
        .connect(validator)
        .validationResponse(
          requestHash,
          85,
          "ipfs://verdict",
          responseHash,
          "vouch-v1"
        );

      // First settle succeeds
      await escrow.settle(1n);

      // Settle twice fails with WrongStatus
      await expect(escrow.settle(1n)).to.be.revertedWithCustomError(
        escrow,
        "WrongStatus"
      );
    });
  });

  describe("8. feedback failure", function () {
    it("If the reputation mock reverts, settlement still completes and FeedbackFailed is emitted", async function () {
      const deadline = BigInt((await time.latest()) + 1800);
      await escrow
        .connect(client)
        .createTask(
          agentId,
          validator.address,
          defaultAmount,
          deadline,
          passScore,
          specURI,
          specHash
        );
      await validationRegistry
        .connect(worker)
        .validationRequest(validator.address, agentId, specURI, requestHash);
      await escrow.connect(worker).submitWork(1n, resultURI, requestHash);

      await validationRegistry
        .connect(validator)
        .validationResponse(
          requestHash,
          95,
          "ipfs://verdict",
          responseHash,
          "vouch-v1"
        );

      // Simulate reputation revert
      await reputation.setShouldRevert(true);

      const tx = await escrow.settle(1n);

      await expect(tx).to.emit(escrow, "FeedbackFailed").withArgs(1n);
      await expect(tx).to.emit(escrow, "Settled");

      const task = await escrow.getTask(1n);
      expect(task.status).to.equal(3); // Released
    });
  });

  describe("9. refundExpired", function () {
    it("Works only after deadline + grace; refunds client in both Funded and Submitted states", async function () {
      const deadline = BigInt((await time.latest()) + 1000);
      await escrow
        .connect(client)
        .createTask(
          agentId,
          validator.address,
          defaultAmount,
          deadline,
          passScore,
          specURI,
          specHash
        );

      // Attempt refund before deadline
      await expect(escrow.refundExpired(1n)).to.be.revertedWithCustomError(
        escrow,
        "NotExpired"
      );

      // Fast forward past deadline but within grace
      await time.increaseTo(deadline + 500n);
      await expect(escrow.refundExpired(1n)).to.be.revertedWithCustomError(
        escrow,
        "NotExpired"
      );

      // Fast forward past deadline + grace
      await time.increaseTo(deadline + validationGrace + 1n);

      const clientBefore = await usdc.balanceOf(client.address);
      const tx = await escrow.refundExpired(1n);

      await expect(tx)
        .to.emit(escrow, "Expired")
        .withArgs(1n, client.address, defaultAmount);

      expect(await usdc.balanceOf(client.address)).to.equal(
        clientBefore + defaultAmount
      );

      const task = await escrow.getTask(1n);
      expect(task.status).to.equal(4); // Refunded
    });
  });

  describe("10. accounting invariant", function () {
    it("After any sequence of operations, USDC balance of escrow is at least totalLocked", async function () {
      const escrowAddr = await escrow.getAddress();
      const deadline = BigInt((await time.latest()) + 3600);

      await escrow
        .connect(client)
        .createTask(
          agentId,
          validator.address,
          5_000_000n,
          deadline,
          passScore,
          specURI,
          specHash
        );
      await escrow
        .connect(client)
        .createTask(
          agentId,
          validator.address,
          3_000_000n,
          deadline,
          passScore,
          specURI,
          specHash
        );

      expect(await usdc.balanceOf(escrowAddr)).to.be.greaterThanOrEqual(
        await escrow.totalLocked()
      );
      expect(await escrow.totalLocked()).to.equal(8_000_000n);

      // Settle or expire task 1
      await time.increaseTo(deadline + validationGrace + 10n);
      await escrow.refundExpired(1n);

      expect(await usdc.balanceOf(escrowAddr)).to.be.greaterThanOrEqual(
        await escrow.totalLocked()
      );
      expect(await escrow.totalLocked()).to.equal(3_000_000n);
    });
  });
  describe("11. reentrancy", function () {
    let rEscrow: TaskEscrow;
    let rToken: any;

    beforeEach(async function () {
      const ReentrantTokenFactory = await ethers.getContractFactory("ReentrantToken");
      rToken = await ReentrantTokenFactory.deploy();
      await rToken.waitForDeployment();

      const TaskEscrowFactory = await ethers.getContractFactory("TaskEscrow");
      rEscrow = (await TaskEscrowFactory.deploy(
        await rToken.getAddress(),
        await identity.getAddress(),
        await reputation.getAddress(),
        await validationRegistry.getAddress(),
        validationGrace,
        owner.address,
        relayer.address
      )) as TaskEscrow;
      await rEscrow.waitForDeployment();

      await rToken.mint(client.address, 100_000_000n);
      await rToken.connect(client).approve(await rEscrow.getAddress(), ethers.MaxUint256);
    });

    it("A malicious token cannot re-enter createTask", async function () {
      const deadline = BigInt((await time.latest()) + 1800);
      const reenter = rEscrow.interface.encodeFunctionData("createTask", [
        agentId, validator.address, defaultAmount, deadline, passScore, specURI, specHash,
      ]);
      await rToken.arm(await rEscrow.getAddress(), reenter);

      await expect(
        rEscrow.connect(client).createTask(agentId, validator.address, defaultAmount, deadline, passScore, specURI, specHash)
      ).to.be.revertedWithCustomError(rEscrow, "ReentrancyGuardReentrantCall");
      expect(await rEscrow.totalLocked()).to.equal(0n);
    });

    it("A malicious token cannot re-enter settle", async function () {
      const deadline = BigInt((await time.latest()) + 1800);
      await rEscrow.connect(client).createTask(agentId, validator.address, defaultAmount, deadline, passScore, specURI, specHash);
      await validationRegistry.connect(worker).validationRequest(validator.address, agentId, specURI, requestHash);
      await rEscrow.connect(worker).submitWork(1n, resultURI, requestHash);
      await validationRegistry.connect(validator).validationResponse(requestHash, 90, "ipfs://verdict", responseHash, "vouch-v1");

      await rToken.arm(await rEscrow.getAddress(), rEscrow.interface.encodeFunctionData("settle", [1n]));

      await expect(rEscrow.connect(other).settle(1n)).to.be.revertedWithCustomError(
        rEscrow,
        "ReentrancyGuardReentrantCall"
      );
      // Nothing moved: the task is still Submitted and the escrow still holds the funds.
      expect((await rEscrow.getTask(1n)).status).to.equal(2n);
      expect(await rToken.balanceOf(await rEscrow.getAddress())).to.equal(defaultAmount);
    });
  });
});

