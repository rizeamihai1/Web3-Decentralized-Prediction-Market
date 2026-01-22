// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/**
 * @title BettingToken
 * @dev Token simplu pentru testarea platformei. Include un "faucet".
 */
contract BettingToken is ERC20 {
    constructor() ERC20("Polymarket Clone Token", "PMT") {
        // Mint initial 1 milion tokens catre cel care face deploy
        _mint(msg.sender, 1000000 * 10 ** decimals());
    }

    /**
     * @dev Functie de faucet pentru ca userii sa isi dea singuri tokeni la teste.
     */
    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}
