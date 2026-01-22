// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./BettingMath.sol";

/**
 * @title BettingMathTest
 * @dev Test wrapper contract for BettingMath library
 * This allows us to test the library functions directly
 */
contract BettingMathTest {
    function calculateShares(
        uint256 betAmount,
        uint256 outcomePool,
        uint256 oppositePool
    ) external pure returns (uint256) {
        return BettingMath.calculateShares(betAmount, outcomePool, oppositePool);
    }
}
