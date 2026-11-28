// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

contract DemoRugToken is ERC20, Ownable {
    bool public transfersPaused;

    event TransfersPausedToggled(bool paused);

    constructor() ERC20("Demo Rug Token", "RUG") Ownable(msg.sender) {
        _mint(msg.sender, 1_000_000 * 10 ** decimals());
    }

    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }

    function toggleTransfersPaused() external onlyOwner {
        transfersPaused = !transfersPaused;
        emit TransfersPausedToggled(transfersPaused);
    }

    function _update(address from, address to, uint256 value) internal override {
        if (transfersPaused && from != address(0) && to != address(0)) {
            revert("Transfers paused");
        }
        super._update(from, to, value);
    }
}

