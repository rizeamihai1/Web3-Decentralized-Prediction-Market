const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("BettingMath Library", function () {
  let bettingMathTest;

  beforeEach(async function () {
    const BettingMathTest = await ethers.getContractFactory("BettingMathTest");
    bettingMathTest = await BettingMathTest.deploy();
    await bettingMathTest.waitForDeployment();
  });

  describe("calculateShares - Pure Function Tests", function () {
    it("Should return 1:1 shares for first bet when pools are empty", async function () {
      const betAmount = ethers.parseUnits("100", 18);
      const outcomePool = 0n;
      const oppositePool = 0n;

      const shares = await bettingMathTest.calculateShares(
        betAmount,
        outcomePool,
        oppositePool
      );

      expect(shares).to.equal(betAmount);
    });

    it("Should calculate shares correctly when both pools are equal", async function () {
      const betAmount = ethers.parseUnits("100", 18);
      const outcomePool = ethers.parseUnits("1000", 18);
      const oppositePool = ethers.parseUnits("1000", 18);

      const shares = await bettingMathTest.calculateShares(
        betAmount,
        outcomePool,
        oppositePool
      );

      const expectedShares = (betAmount * (outcomePool + oppositePool + betAmount)) / (outcomePool + betAmount);
      expect(shares).to.equal(expectedShares);
    });

    it("Should give more shares when betting on less popular outcome", async function () {
      const betAmount = ethers.parseUnits("100", 18);
      const smallOutcomePool = ethers.parseUnits("500", 18);
      const largeOppositePool = ethers.parseUnits("1500", 18);

      const sharesForLessPopular = await bettingMathTest.calculateShares(
        betAmount,
        smallOutcomePool,
        largeOppositePool
      );

      const sharesForMorePopular = await bettingMathTest.calculateShares(
        betAmount,
        largeOppositePool,
        smallOutcomePool
      );

      expect(sharesForLessPopular).to.be.gt(sharesForMorePopular);
    });

    it("Should handle large bet amounts", async function () {
      const betAmount = ethers.parseUnits("10000", 18);
      const outcomePool = ethers.parseUnits("5000", 18);
      const oppositePool = ethers.parseUnits("5000", 18);

      const shares = await bettingMathTest.calculateShares(
        betAmount,
        outcomePool,
        oppositePool
      );

      expect(shares).to.be.gt(0);
    });

    it("Should be deterministic - same inputs give same outputs", async function () {
      const betAmount = ethers.parseUnits("100", 18);
      const outcomePool = ethers.parseUnits("500", 18);
      const oppositePool = ethers.parseUnits("800", 18);

      const shares1 = await bettingMathTest.calculateShares(
        betAmount,
        outcomePool,
        oppositePool
      );

      const shares2 = await bettingMathTest.calculateShares(
        betAmount,
        outcomePool,
        oppositePool
      );

      expect(shares1).to.equal(shares2);
    });

    it("Should always return positive shares for positive bet", async function () {
      const testCases = [
        { bet: "1", outcome: "100", opposite: "200" },
        { bet: "100", outcome: "1000", opposite: "500" },
        { bet: "500", outcome: "0", opposite: "1000" }
      ];

      for (const testCase of testCases) {
        const shares = await bettingMathTest.calculateShares(
          ethers.parseUnits(testCase.bet, 18),
          ethers.parseUnits(testCase.outcome, 18),
          ethers.parseUnits(testCase.opposite, 18)
        );
        expect(shares).to.be.gt(0);
      }
    });
  });
});
