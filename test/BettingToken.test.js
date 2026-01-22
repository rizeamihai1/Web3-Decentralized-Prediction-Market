const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("BettingToken", function () {
  let bettingToken;
  let owner;
  let addr1;
  let addr2;

  beforeEach(async function () {
    [owner, addr1, addr2] = await ethers.getSigners();

    const BettingToken = await ethers.getContractFactory("BettingToken");
    bettingToken = await BettingToken.deploy();
    await bettingToken.waitForDeployment();
  });

  describe("Deployment", function () {
    it("Should set the correct name and symbol", async function () {
      expect(await bettingToken.name()).to.equal("Polymarket Clone Token");
      expect(await bettingToken.symbol()).to.equal("PMT");
    });

    it("Should mint initial supply to deployer", async function () {
      const deployerBalance = await bettingToken.balanceOf(owner.address);
      const expectedSupply = ethers.parseUnits("1000000", 18);
      expect(deployerBalance).to.equal(expectedSupply);
    });

    it("Should have correct total supply", async function () {
      const totalSupply = await bettingToken.totalSupply();
      const expectedSupply = ethers.parseUnits("1000000", 18);
      expect(totalSupply).to.equal(expectedSupply);
    });

    it("Should have 18 decimals", async function () {
      expect(await bettingToken.decimals()).to.equal(18);
    });
  });

  describe("Minting (Faucet)", function () {
    it("Should allow anyone to mint tokens", async function () {
      const mintAmount = ethers.parseUnits("1000", 18);

      await bettingToken.connect(addr1).mint(addr1.address, mintAmount);

      const balance = await bettingToken.balanceOf(addr1.address);
      expect(balance).to.equal(mintAmount);
    });

    it("Should mint to specified address", async function () {
      const mintAmount = ethers.parseUnits("500", 18);

      await bettingToken.connect(addr1).mint(addr2.address, mintAmount);

      const balance = await bettingToken.balanceOf(addr2.address);
      expect(balance).to.equal(mintAmount);
    });

    it("Should increase total supply when minting", async function () {
      const initialSupply = await bettingToken.totalSupply();
      const mintAmount = ethers.parseUnits("1000", 18);

      await bettingToken.mint(addr1.address, mintAmount);

      const newSupply = await bettingToken.totalSupply();
      expect(newSupply).to.equal(initialSupply + mintAmount);
    });

    it("Should emit Transfer event on mint", async function () {
      const mintAmount = ethers.parseUnits("100", 18);

      await expect(bettingToken.mint(addr1.address, mintAmount))
        .to.emit(bettingToken, "Transfer")
        .withArgs(ethers.ZeroAddress, addr1.address, mintAmount);
    });
  });

  describe("ERC20 Standard Functions", function () {
    it("Should transfer tokens between accounts", async function () {
      const transferAmount = ethers.parseUnits("100", 18);

      await bettingToken.transfer(addr1.address, transferAmount);

      const addr1Balance = await bettingToken.balanceOf(addr1.address);
      expect(addr1Balance).to.equal(transferAmount);
    });

    it("Should fail transfer if sender has insufficient balance", async function () {
      const initialAddr1Balance = await bettingToken.balanceOf(addr1.address);

      await expect(
        bettingToken.connect(addr1).transfer(owner.address, ethers.parseUnits("1", 18))
      ).to.be.reverted;
    });

    it("Should update balances after transfers", async function () {
      const initialOwnerBalance = await bettingToken.balanceOf(owner.address);
      const transferAmount = ethers.parseUnits("100", 18);

      await bettingToken.transfer(addr1.address, transferAmount);
      await bettingToken.transfer(addr2.address, transferAmount);

      const finalOwnerBalance = await bettingToken.balanceOf(owner.address);
      expect(finalOwnerBalance).to.equal(initialOwnerBalance - (transferAmount * 2n));
    });

    it("Should approve token spending", async function () {
      const approveAmount = ethers.parseUnits("500", 18);

      await bettingToken.approve(addr1.address, approveAmount);

      const allowance = await bettingToken.allowance(owner.address, addr1.address);
      expect(allowance).to.equal(approveAmount);
    });

    it("Should transfer tokens using transferFrom with approval", async function () {
      const transferAmount = ethers.parseUnits("100", 18);

      await bettingToken.approve(addr1.address, transferAmount);
      await bettingToken.connect(addr1).transferFrom(owner.address, addr2.address, transferAmount);

      const addr2Balance = await bettingToken.balanceOf(addr2.address);
      expect(addr2Balance).to.equal(transferAmount);
    });

    it("Should fail transferFrom without approval", async function () {
      const transferAmount = ethers.parseUnits("100", 18);

      await expect(
        bettingToken.connect(addr1).transferFrom(owner.address, addr2.address, transferAmount)
      ).to.be.reverted;
    });

    it("Should emit Approval event", async function () {
      const approveAmount = ethers.parseUnits("500", 18);

      await expect(bettingToken.approve(addr1.address, approveAmount))
        .to.emit(bettingToken, "Approval")
        .withArgs(owner.address, addr1.address, approveAmount);
    });
  });
});
