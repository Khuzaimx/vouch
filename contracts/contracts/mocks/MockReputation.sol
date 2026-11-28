// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IReputationRegistry} from "../interfaces/IReputationRegistry.sol";

contract MockReputation is IReputationRegistry {
    struct FeedbackCall {
        uint256 agentId;
        int128 value;
        uint8 valueDecimals;
        string tag1;
        string tag2;
        string endpoint;
        string feedbackURI;
        bytes32 feedbackHash;
    }

    FeedbackCall[] public feedbackCalls;
    bool public shouldRevert;

    function setShouldRevert(bool revert_) external {
        shouldRevert = revert_;
    }

    function giveFeedback(
        uint256 agentId,
        int128 value,
        uint8 valueDecimals,
        string calldata tag1,
        string calldata tag2,
        string calldata endpoint,
        string calldata feedbackURI,
        bytes32 feedbackHash
    ) external override {
        if (shouldRevert) revert("Simulated reputation failure");
        feedbackCalls.push(
            FeedbackCall({
                agentId: agentId,
                value: value,
                valueDecimals: valueDecimals,
                tag1: tag1,
                tag2: tag2,
                endpoint: endpoint,
                feedbackURI: feedbackURI,
                feedbackHash: feedbackHash
            })
        );
    }

    function getFeedbackCallsCount() external view returns (uint256) {
        return feedbackCalls.length;
    }

    function getSummary(
        uint256,
        address[] calldata,
        string calldata,
        string calldata
    ) external pure override returns (uint64 count, int128 summaryValue, uint8 summaryValueDecimals) {
        return (1, 85, 0);
    }
}

