// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title BettingMath
 * @dev Librarie pentru calculele matematice ale cotelor.
 * Bifeaza cerinta: Utilizare librarii + Functii PURE.
 */
library BettingMath {
    /**
     * @dev Calculeaza numarul de shares (actiuni) primite pentru un pariu.
     * Formula simplificata de tip "Fixed Product" adaptat.
     */
    function calculateShares(
        uint256 betAmount,
        uint256 outcomePool,
        uint256 oppositePool
    ) internal pure returns (uint256) {
        // Evitam impartirea la 0
        uint256 totalPool = outcomePool + oppositePool;

        // Daca e primul pariu in pool, raportul e 1:1
        if (totalPool == 0) {
            return betAmount;
        }

        // Formula: Cu cat pool-ul pe care pariezi e mai mic, cu atat primesti mai multe shares (cota mai buna)
        // (Reward potential mai mare pentru risc mai mare)
        return
            (betAmount * (totalPool + betAmount)) / (outcomePool + betAmount);
    }
}
