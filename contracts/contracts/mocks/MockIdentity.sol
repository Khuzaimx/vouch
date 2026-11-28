// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IIdentityRegistry} from "../interfaces/IIdentityRegistry.sol";

contract MockIdentity is IIdentityRegistry {
    mapping(uint256 => address) public owners;
    mapping(uint256 => address) public agentWallets;
    mapping(uint256 => address) public approved;
    mapping(address => mapping(address => bool)) public operators;

    function setAgent(uint256 agentId, address owner, address wallet) external {
        owners[agentId] = owner;
        agentWallets[agentId] = wallet;
    }

    function setApproved(uint256 agentId, address spender) external {
        approved[agentId] = spender;
    }

    function setApprovalForAll(address operator, bool isApproved) external {
        operators[msg.sender][operator] = isApproved;
    }

    function ownerOf(uint256 agentId) external view override returns (address) {
        address o = owners[agentId];
        require(o != address(0), "ERC721NonexistentToken");
        return o;
    }

    function getAgentWallet(uint256 agentId) external view override returns (address) {
        return agentWallets[agentId];
    }

    function isAuthorizedOrOwner(address spender, uint256 agentId) external view override returns (bool) {
        address owner = owners[agentId];
        if (owner == address(0)) return false;
        return (spender == owner || spender == agentWallets[agentId] || approved[agentId] == spender || operators[owner][spender]);
    }

    function getApproved(uint256 agentId) external view override returns (address) {
        return approved[agentId];
    }

    function isApprovedForAll(address owner, address operator) external view override returns (bool) {
        return operators[owner][operator];
    }
}

