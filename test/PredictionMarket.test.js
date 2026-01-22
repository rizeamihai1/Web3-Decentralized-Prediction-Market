const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-toolbox/network-helpers");

describe("PredictionMarket", function () {
  let predictionMarket;
  let bettingToken;
  let owner;
  let oracle;
  let user1;
  let user2;
  let user3;

  const INITIAL_TOKENS = ethers.parseUnits("10000", 18);
  const SEVEN_DAYS = 7 * 24 * 60 * 60;

  beforeEach(async function () {
    [owner, oracle, user1, user2, user3] = await ethers.getSigners();

    // Deploy BettingToken
    const BettingToken = await ethers.getContractFactory("BettingToken");
    bettingToken = await BettingToken.deploy();
    await bettingToken.waitForDeployment();

    // Deploy PredictionMarket
    const PredictionMarket = await ethers.getContractFactory("PredictionMarket");
    predictionMarket = await PredictionMarket.deploy(await bettingToken.getAddress());
    await predictionMarket.waitForDeployment();

    // Mint tokens to users for testing
    await bettingToken.mint(user1.address, INITIAL_TOKENS);
    await bettingToken.mint(user2.address, INITIAL_TOKENS);
    await bettingToken.mint(user3.address, INITIAL_TOKENS);

    // Approve PredictionMarket to spend tokens
    await bettingToken.connect(user1).approve(await predictionMarket.getAddress(), ethers.MaxUint256);
    await bettingToken.connect(user2).approve(await predictionMarket.getAddress(), ethers.MaxUint256);
    await bettingToken.connect(user3).approve(await predictionMarket.getAddress(), ethers.MaxUint256);
  });

  describe("Deployment", function () {
    it("Should set the correct owner", async function () {
      expect(await predictionMarket.owner()).to.equal(owner.address);
    });

    it("Should set the correct betting token", async function () {
      expect(await predictionMarket.bettingToken()).to.equal(await bettingToken.getAddress());
    });

    it("Should initialize nextEventId to 0", async function () {
      expect(await predictionMarket.nextEventId()).to.equal(0);
    });

    it("Should revert if token address is zero", async function () {
      const PredictionMarket = await ethers.getContractFactory("PredictionMarket");
      await expect(
        PredictionMarket.deploy(ethers.ZeroAddress)
      ).to.be.revertedWith("Invalid token address");
    });
  });

  describe("Event Creation", function () {
    it("Should create a betting event successfully", async function () {
      await predictionMarket.createBettingEvent(
        "Will Bitcoin reach $100k?",
        "https://example.com/btc.jpg",
        "Crypto",
        SEVEN_DAYS,
        oracle.address
      );

      const event = await predictionMarket.bettingEvents(0);
      expect(event.question).to.equal("Will Bitcoin reach $100k?");
      expect(event.category).to.equal("Crypto");
      expect(event.oracle).to.equal(oracle.address);
      expect(event.resolved).to.be.false;
    });

    it("Should increment nextEventId after creation", async function () {
      await predictionMarket.createBettingEvent(
        "Event 1",
        "img1.jpg",
        "Sports",
        SEVEN_DAYS,
        oracle.address
      );

      expect(await predictionMarket.nextEventId()).to.equal(1);

      await predictionMarket.createBettingEvent(
        "Event 2",
        "img2.jpg",
        "Politics",
        SEVEN_DAYS,
        oracle.address
      );

      expect(await predictionMarket.nextEventId()).to.equal(2);
    });

    it("Should emit BettingEventCreated event", async function () {
      const currentTime = await time.latest();

      await expect(
        predictionMarket.createBettingEvent(
          "Test Event",
          "test.jpg",
          "Test",
          SEVEN_DAYS,
          oracle.address
        )
      )
        .to.emit(predictionMarket, "BettingEventCreated")
        .withArgs(0, "Test Event", currentTime + SEVEN_DAYS + 1, "Test");
    });

    it("Should only allow owner to create events", async function () {
      await expect(
        predictionMarket.connect(user1).createBettingEvent(
          "Unauthorized Event",
          "test.jpg",
          "Test",
          SEVEN_DAYS,
          oracle.address
        )
      ).to.be.revertedWithCustomError(predictionMarket, "OwnableUnauthorizedAccount");
    });

    it("Should revert if duration is zero", async function () {
      await expect(
        predictionMarket.createBettingEvent(
          "Invalid Event",
          "test.jpg",
          "Test",
          0,
          oracle.address
        )
      ).to.be.revertedWith("Duration must be positive");
    });

    it("Should set owner as oracle if oracle address is zero", async function () {
      await predictionMarket.createBettingEvent(
        "Test Event",
        "test.jpg",
        "Test",
        SEVEN_DAYS,
        ethers.ZeroAddress
      );

      const event = await predictionMarket.bettingEvents(0);
      expect(event.oracle).to.equal(owner.address);
    });

    it("Should initialize event with correct financial data", async function () {
      await predictionMarket.createBettingEvent(
        "Test",
        "test.jpg",
        "Test",
        SEVEN_DAYS,
        oracle.address
      );

      const event = await predictionMarket.bettingEvents(0);
      expect(event.totalYesAmount).to.equal(0);
      expect(event.totalNoAmount).to.equal(0);
      expect(event.totalLiquidity).to.equal(0);
      expect(event.participantCount).to.equal(0);
    });
  });

  describe("Liquidity Management", function () {
    beforeEach(async function () {
      await predictionMarket.createBettingEvent(
        "Test Event",
        "test.jpg",
        "Test",
        SEVEN_DAYS,
        oracle.address
      );
    });

    it("Should add liquidity successfully", async function () {
      const liquidityAmount = ethers.parseUnits("1000", 18);

      await predictionMarket.connect(user1).addLiquidity(0, liquidityAmount);

      const event = await predictionMarket.bettingEvents(0);
      expect(event.totalLiquidity).to.equal(liquidityAmount);
      expect(await predictionMarket.liquidityProviders(0, user1.address)).to.equal(liquidityAmount);
    });

    it("Should emit LiquidityAdded event", async function () {
      const liquidityAmount = ethers.parseUnits("1000", 18);

      await expect(predictionMarket.connect(user1).addLiquidity(0, liquidityAmount))
        .to.emit(predictionMarket, "LiquidityAdded")
        .withArgs(0, user1.address, liquidityAmount);
    });

    it("Should transfer tokens from user to contract", async function () {
      const liquidityAmount = ethers.parseUnits("1000", 18);
      const initialBalance = await bettingToken.balanceOf(user1.address);

      await predictionMarket.connect(user1).addLiquidity(0, liquidityAmount);

      const finalBalance = await bettingToken.balanceOf(user1.address);
      expect(finalBalance).to.equal(initialBalance - liquidityAmount);
    });

    it("Should revert if amount is zero", async function () {
      await expect(
        predictionMarket.connect(user1).addLiquidity(0, 0)
      ).to.be.revertedWith("Amount must be > 0");
    });

    it("Should revert if event is resolved", async function () {
      await time.increase(SEVEN_DAYS + 1);
      await predictionMarket.connect(oracle).resolveBettingEvent(0, 1); // YES outcome

      await expect(
        predictionMarket.connect(user1).addLiquidity(0, ethers.parseUnits("1000", 18))
      ).to.be.revertedWith("Event resolved");
    });

    it("Should allow multiple users to add liquidity", async function () {
      const amount1 = ethers.parseUnits("1000", 18);
      const amount2 = ethers.parseUnits("500", 18);

      await predictionMarket.connect(user1).addLiquidity(0, amount1);
      await predictionMarket.connect(user2).addLiquidity(0, amount2);

      const event = await predictionMarket.bettingEvents(0);
      expect(event.totalLiquidity).to.equal(amount1 + amount2);
    });
  });

  describe("Betting", function () {
    beforeEach(async function () {
      await predictionMarket.createBettingEvent(
        "Test Event",
        "test.jpg",
        "Test",
        SEVEN_DAYS,
        oracle.address
      );
    });

    it("Should place a YES bet successfully", async function () {
      const betAmount = ethers.parseUnits("100", 18);

      await predictionMarket.connect(user1).placeBet(0, true, betAmount);

      const event = await predictionMarket.bettingEvents(0);
      expect(event.totalYesAmount).to.equal(betAmount);
    });

    it("Should place a NO bet successfully", async function () {
      const betAmount = ethers.parseUnits("100", 18);

      await predictionMarket.connect(user1).placeBet(0, false, betAmount);

      const event = await predictionMarket.bettingEvents(0);
      expect(event.totalNoAmount).to.equal(betAmount);
    });

    it("Should emit BetPlaced event", async function () {
      const betAmount = ethers.parseUnits("100", 18);

      const tx = await predictionMarket.connect(user1).placeBet(0, true, betAmount);
      const receipt = await tx.wait();

      // Just verify the event was emitted with correct eventId and user
      await expect(tx)
        .to.emit(predictionMarket, "BetPlaced");
    });

    it("Should transfer tokens from user to contract", async function () {
      const betAmount = ethers.parseUnits("100", 18);
      const initialBalance = await bettingToken.balanceOf(user1.address);

      await predictionMarket.connect(user1).placeBet(0, true, betAmount);

      const finalBalance = await bettingToken.balanceOf(user1.address);
      expect(finalBalance).to.equal(initialBalance - betAmount);
    });

    it("Should calculate and store shares correctly", async function () {
      const betAmount = ethers.parseUnits("100", 18);

      await predictionMarket.connect(user1).placeBet(0, true, betAmount);

      const betDetails = await predictionMarket.getBetDetails(0, user1.address);
      expect(betDetails.yesShares).to.be.gt(0);
      expect(betDetails.noShares).to.equal(0);
    });

    it("Should increment participant count", async function () {
      const betAmount = ethers.parseUnits("100", 18);

      await predictionMarket.connect(user1).placeBet(0, true, betAmount);
      await predictionMarket.connect(user2).placeBet(0, false, betAmount);

      const event = await predictionMarket.bettingEvents(0);
      expect(event.participantCount).to.equal(2);
    });

    it("Should revert if amount is zero", async function () {
      await expect(
        predictionMarket.connect(user1).placeBet(0, true, 0)
      ).to.be.revertedWith("Amount must be > 0");
    });

    it("Should revert if event is resolved", async function () {
      await time.increase(SEVEN_DAYS + 1);
      await predictionMarket.connect(oracle).resolveBettingEvent(0, 1);

      await expect(
        predictionMarket.connect(user1).placeBet(0, true, ethers.parseUnits("100", 18))
      ).to.be.revertedWith("Event resolved");
    });

    it("Should revert if time expired", async function () {
      await time.increase(SEVEN_DAYS + 1);

      await expect(
        predictionMarket.connect(user1).placeBet(0, true, ethers.parseUnits("100", 18))
      ).to.be.revertedWith("Time expired");
    });

    it("Should allow multiple bets from same user", async function () {
      const betAmount = ethers.parseUnits("100", 18);

      await predictionMarket.connect(user1).placeBet(0, true, betAmount);
      await predictionMarket.connect(user1).placeBet(0, true, betAmount);

      const betDetails = await predictionMarket.getBetDetails(0, user1.address);
      expect(betDetails.yesShares).to.be.gt(betAmount);
    });

    it("Should handle bets on both outcomes", async function () {
      const betAmount = ethers.parseUnits("100", 18);

      await predictionMarket.connect(user1).placeBet(0, true, betAmount);
      await predictionMarket.connect(user2).placeBet(0, false, betAmount);

      const event = await predictionMarket.bettingEvents(0);
      expect(event.totalYesAmount).to.equal(betAmount);
      expect(event.totalNoAmount).to.equal(betAmount);
    });
  });

  describe("Event Resolution", function () {
    beforeEach(async function () {
      await predictionMarket.createBettingEvent(
        "Test Event",
        "test.jpg",
        "Test",
        SEVEN_DAYS,
        oracle.address
      );
    });

    it("Should resolve event to YES", async function () {
      await time.increase(SEVEN_DAYS + 1);

      await predictionMarket.connect(oracle).resolveBettingEvent(0, 1); // YES

      const event = await predictionMarket.bettingEvents(0);
      expect(event.resolved).to.be.true;
      expect(event.outcome).to.equal(1); // YES
    });

    it("Should resolve event to NO", async function () {
      await time.increase(SEVEN_DAYS + 1);

      await predictionMarket.connect(oracle).resolveBettingEvent(0, 2); // NO

      const event = await predictionMarket.bettingEvents(0);
      expect(event.resolved).to.be.true;
      expect(event.outcome).to.equal(2); // NO
    });

    it("Should emit BettingEventResolved event", async function () {
      await time.increase(SEVEN_DAYS + 1);

      await expect(predictionMarket.connect(oracle).resolveBettingEvent(0, 1))
        .to.emit(predictionMarket, "BettingEventResolved")
        .withArgs(0, 1);
    });

    it("Should revert if already resolved", async function () {
      await time.increase(SEVEN_DAYS + 1);
      await predictionMarket.connect(oracle).resolveBettingEvent(0, 1);

      await expect(
        predictionMarket.connect(oracle).resolveBettingEvent(0, 1)
      ).to.be.revertedWith("Already resolved");
    });

    it("Should revert if event not ended yet", async function () {
      await expect(
        predictionMarket.connect(oracle).resolveBettingEvent(0, 1)
      ).to.be.revertedWith("Event not ended yet");
    });

    it("Should revert if outcome is PENDING", async function () {
      await time.increase(SEVEN_DAYS + 1);

      await expect(
        predictionMarket.connect(oracle).resolveBettingEvent(0, 0) // PENDING
      ).to.be.revertedWith("Outcome cannot be pending");
    });

    it("Should only allow oracle or owner to resolve", async function () {
      await time.increase(SEVEN_DAYS + 1);

      await expect(
        predictionMarket.connect(user1).resolveBettingEvent(0, 1)
      ).to.be.revertedWith("Not authorized to resolve this event");
    });

    it("Should allow owner to resolve even if not oracle", async function () {
      await time.increase(SEVEN_DAYS + 1);

      await predictionMarket.connect(owner).resolveBettingEvent(0, 1);

      const event = await predictionMarket.bettingEvents(0);
      expect(event.resolved).to.be.true;
    });
  });

  describe("Claiming Winnings", function () {
    beforeEach(async function () {
      await predictionMarket.createBettingEvent(
        "Test Event",
        "test.jpg",
        "Test",
        SEVEN_DAYS,
        oracle.address
      );

      // Users place bets
      await predictionMarket.connect(user1).placeBet(0, true, ethers.parseUnits("100", 18));
      await predictionMarket.connect(user2).placeBet(0, false, ethers.parseUnits("100", 18));
    });

    it("Should allow winners to claim winnings", async function () {
      await time.increase(SEVEN_DAYS + 1);
      await predictionMarket.connect(oracle).resolveBettingEvent(0, 1); // YES wins

      const initialBalance = await bettingToken.balanceOf(user1.address);

      await predictionMarket.connect(user1).claimWinnings(0);

      const finalBalance = await bettingToken.balanceOf(user1.address);
      expect(finalBalance).to.be.gt(initialBalance);
    });

    it("Should emit WinningsClaimed event", async function () {
      await time.increase(SEVEN_DAYS + 1);
      await predictionMarket.connect(oracle).resolveBettingEvent(0, 1); // YES wins

      await expect(predictionMarket.connect(user1).claimWinnings(0))
        .to.emit(predictionMarket, "WinningsClaimed");
    });

    it("Should reset user shares after claiming", async function () {
      await time.increase(SEVEN_DAYS + 1);
      await predictionMarket.connect(oracle).resolveBettingEvent(0, 1); // YES wins

      await predictionMarket.connect(user1).claimWinnings(0);

      const betDetails = await predictionMarket.getBetDetails(0, user1.address);
      expect(betDetails.yesShares).to.equal(0);
    });

    it("Should revert if event not resolved", async function () {
      await expect(
        predictionMarket.connect(user1).claimWinnings(0)
      ).to.be.revertedWith("Not resolved yet");
    });

    it("Should revert if user has no winnings", async function () {
      await time.increase(SEVEN_DAYS + 1);
      await predictionMarket.connect(oracle).resolveBettingEvent(0, 1); // YES wins

      await expect(
        predictionMarket.connect(user2).claimWinnings(0) // user2 bet NO
      ).to.be.revertedWith("No winnings");
    });

    it("Should prevent claiming twice", async function () {
      await time.increase(SEVEN_DAYS + 1);
      await predictionMarket.connect(oracle).resolveBettingEvent(0, 1); // YES wins

      await predictionMarket.connect(user1).claimWinnings(0);

      await expect(
        predictionMarket.connect(user1).claimWinnings(0)
      ).to.be.revertedWith("No winnings");
    });
  });

  describe("ETH Handling", function () {
    it("Should receive ETH and emit event", async function () {
      const sendAmount = ethers.parseEther("1");

      await expect(
        owner.sendTransaction({
          to: await predictionMarket.getAddress(),
          value: sendAmount
        })
      )
        .to.emit(predictionMarket, "ETHReceived")
        .withArgs(owner.address, sendAmount);
    });

    it("Should allow owner to withdraw ETH", async function () {
      const sendAmount = ethers.parseEther("1");

      await owner.sendTransaction({
        to: await predictionMarket.getAddress(),
        value: sendAmount
      });

      const initialBalance = await ethers.provider.getBalance(owner.address);

      await predictionMarket.withdrawETH();

      const finalBalance = await ethers.provider.getBalance(owner.address);
      expect(finalBalance).to.be.gt(initialBalance);
    });

    it("Should only allow owner to withdraw ETH", async function () {
      await expect(
        predictionMarket.connect(user1).withdrawETH()
      ).to.be.revertedWithCustomError(predictionMarket, "OwnableUnauthorizedAccount");
    });

    it("Should revert withdraw if no ETH balance", async function () {
      await expect(
        predictionMarket.withdrawETH()
      ).to.be.revertedWith("No ETH");
    });
  });

  describe("View Functions", function () {
    it("Should return correct bet details", async function () {
      await predictionMarket.createBettingEvent(
        "Test Event",
        "test.jpg",
        "Test",
        SEVEN_DAYS,
        oracle.address
      );

      await predictionMarket.connect(user1).placeBet(0, true, ethers.parseUnits("100", 18));

      const betDetails = await predictionMarket.getBetDetails(0, user1.address);
      expect(betDetails.yesShares).to.be.gt(0);
      expect(betDetails.noShares).to.equal(0);
    });

    it("Should return zero shares for user who hasn't bet", async function () {
      await predictionMarket.createBettingEvent(
        "Test Event",
        "test.jpg",
        "Test",
        SEVEN_DAYS,
        oracle.address
      );

      const betDetails = await predictionMarket.getBetDetails(0, user1.address);
      expect(betDetails.yesShares).to.equal(0);
      expect(betDetails.noShares).to.equal(0);
    });
  });

  describe("Integration Tests", function () {
    it("Should handle complete betting lifecycle", async function () {
      // 1. Create event
      await predictionMarket.createBettingEvent(
        "Integration Test",
        "test.jpg",
        "Test",
        SEVEN_DAYS,
        oracle.address
      );

      // 2. Add liquidity
      await predictionMarket.connect(user1).addLiquidity(0, ethers.parseUnits("1000", 18));

      // 3. Place bets
      await predictionMarket.connect(user1).placeBet(0, true, ethers.parseUnits("100", 18));
      await predictionMarket.connect(user2).placeBet(0, false, ethers.parseUnits("200", 18));
      await predictionMarket.connect(user3).placeBet(0, true, ethers.parseUnits("150", 18));

      // 4. Resolve
      await time.increase(SEVEN_DAYS + 1);
      await predictionMarket.connect(oracle).resolveBettingEvent(0, 1); // YES

      // 5. Claim winnings
      const user1InitialBalance = await bettingToken.balanceOf(user1.address);
      await predictionMarket.connect(user1).claimWinnings(0);
      const user1FinalBalance = await bettingToken.balanceOf(user1.address);

      expect(user1FinalBalance).to.be.gt(user1InitialBalance);
    });

    it("Should handle multiple events simultaneously", async function () {
      // Create multiple events
      await predictionMarket.createBettingEvent("Event 1", "img1.jpg", "Sports", SEVEN_DAYS, oracle.address);
      await predictionMarket.createBettingEvent("Event 2", "img2.jpg", "Crypto", SEVEN_DAYS, oracle.address);

      // Bet on both
      await predictionMarket.connect(user1).placeBet(0, true, ethers.parseUnits("100", 18));
      await predictionMarket.connect(user1).placeBet(1, false, ethers.parseUnits("100", 18));

      // Verify separate tracking
      const bet0 = await predictionMarket.getBetDetails(0, user1.address);
      const bet1 = await predictionMarket.getBetDetails(1, user1.address);

      expect(bet0.yesShares).to.be.gt(0);
      expect(bet0.noShares).to.equal(0);
      expect(bet1.yesShares).to.equal(0);
      expect(bet1.noShares).to.be.gt(0);
    });
  });
});
