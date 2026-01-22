const hre = require("hardhat");
const fs = require("fs");

async function main() {
  console.log("Starting deployment...\n");

  // Get deployer account
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying contracts with account:", deployer.address);
  console.log("Account balance:", (await hre.ethers.provider.getBalance(deployer.address)).toString());
  console.log("\n");

  // 1. Deploy BettingToken
  console.log("Deploying BettingToken...");
  const BettingToken = await hre.ethers.getContractFactory("BettingToken");
  const bettingToken = await BettingToken.deploy();
  await bettingToken.waitForDeployment();
  const tokenAddress = await bettingToken.getAddress();
  console.log("BettingToken deployed to:", tokenAddress);
  console.log("   Token Name:", await bettingToken.name());
  console.log("   Token Symbol:", await bettingToken.symbol());
  console.log("   Initial Supply:", (await bettingToken.totalSupply()).toString());
  console.log("\n");

  // 2. Deploy PredictionMarket
  console.log("Deploying PredictionMarket...");
  const PredictionMarket = await hre.ethers.getContractFactory("PredictionMarket");
  const predictionMarket = await PredictionMarket.deploy(tokenAddress);
  await predictionMarket.waitForDeployment();
  const marketAddress = await predictionMarket.getAddress();
  console.log("PredictionMarket deployed to:", marketAddress);
  console.log("   Using Token:", await predictionMarket.bettingToken());
  console.log("   Owner:", await predictionMarket.owner());
  console.log("\n");

  // 3. Summary
  console.log("=====================================");
  console.log("DEPLOYMENT SUMMARY");
  console.log("=====================================");
  console.log("BettingToken:      ", tokenAddress);
  console.log("PredictionMarket:  ", marketAddress);
  console.log("Deployer:          ", deployer.address);
  console.log("=====================================");
  console.log("\n");

  // Get additional signers to use as oracles (do this before saving deployment info)
  const [owner, oracle1, oracle2] = await hre.ethers.getSigners();

  // Save deployment addresses
  const deploymentInfo = {
    network: hre.network.name,
    chainId: (await hre.ethers.provider.getNetwork()).chainId.toString(),
    deployer: deployer.address,
    contracts: {
      BettingToken: tokenAddress,
      PredictionMarket: marketAddress
    },
    oracles: {
      owner: deployer.address,
      oracle1: oracle1.address,
      oracle2: oracle2.address
    },
    timestamp: new Date().toISOString()
  };

  fs.writeFileSync(
    "deployment-info.json",
    JSON.stringify(deploymentInfo, null, 2)
  );
  console.log("Deployment info saved to deployment-info.json\n");

  // Configure Oracle Management System
  console.log("Setting up Oracle Management System...\n");

  console.log("Adding additional oracles:");
  console.log("  Oracle 1:", oracle1.address);
  console.log("  Oracle 2:", oracle2.address);

  // Add oracle1
  const addOracle1Tx = await predictionMarket.addOracle(oracle1.address);
  await addOracle1Tx.wait();
  console.log("  Oracle 1 added successfully!");

  // Add oracle2
  const addOracle2Tx = await predictionMarket.addOracle(oracle2.address);
  await addOracle2Tx.wait();
  console.log("  Oracle 2 added successfully!");

  // Verify total oracles
  const totalOracles = await predictionMarket.totalOracles();
  console.log(`\nTotal Authorized Oracles: ${totalOracles}`);

  // Get all authorized oracles
  const authorizedOracles = await predictionMarket.getAuthorizedOracles();
  console.log("All Authorized Oracles:");
  for (let i = 0; i < authorizedOracles.length; i++) {
    console.log(`   ${i + 1}. ${authorizedOracles[i]}`);
  }
  console.log("");

  // Create multiple betting events with synthetic data
  console.log("Creating synthetic betting events...\n");

  const syntheticEvents = [
    {
      question: "Will Bitcoin reach $100,000 by end of 2025?",
      imageURI: "https://cryptologos.cc/logos/bitcoin-btc-logo.png",
      category: "Crypto",
      duration: 30 * 24 * 60 * 60 // 30 days
    },
    {
      question: "Will Ethereum price exceed $5,000 in 2025?",
      imageURI: "https://cryptologos.cc/logos/ethereum-eth-logo.png",
      category: "Crypto",
      duration: 60 * 24 * 60 * 60 // 60 days
    },
    {
      question: "Will the next US President be a Democrat?",
      imageURI: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a4/Flag_of_the_United_States.svg/320px-Flag_of_the_United_States.svg.png",
      category: "Politics",
      duration: 180 * 24 * 60 * 60 // 180 days
    },
    {
      question: "Will Tesla stock price reach $500 by end of Q2 2025?",
      imageURI: "https://logo.clearbit.com/tesla.com",
      category: "Stocks",
      duration: 90 * 24 * 60 * 60 // 90 days
    },
    {
      question: "Will Real Madrid win the Champions League 2024/2025?",
      imageURI: "https://upload.wikimedia.org/wikipedia/en/5/56/Real_Madrid_CF.svg",
      category: "Sports",
      duration: 120 * 24 * 60 * 60 // 120 days
    },
    {
      question: "Will Apple release a foldable iPhone in 2025?",
      imageURI: "https://logo.clearbit.com/apple.com",
      category: "Technology",
      duration: 365 * 24 * 60 * 60 // 1 year
    },
    {
      question: "Will Solana's price exceed $200 by June 2025?",
      imageURI: "https://cryptologos.cc/logos/solana-sol-logo.png",
      category: "Crypto",
      duration: 150 * 24 * 60 * 60 // 150 days
    },
    {
      question: "Will Manchester City win the Premier League 2024/2025?",
      imageURI: "https://upload.wikimedia.org/wikipedia/en/e/eb/Manchester_City_FC_badge.svg",
      category: "Sports",
      duration: 100 * 24 * 60 * 60 // 100 days
    },
    {
      question: "Will unemployment rate in US drop below 3% in 2025?",
      imageURI: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a4/Flag_of_the_United_States.svg/320px-Flag_of_the_United_States.svg.png",
      category: "Economy",
      duration: 200 * 24 * 60 * 60 // 200 days
    },
    {
      question: "Will OpenAI release GPT-5 in 2025?",
      imageURI: "https://logo.clearbit.com/openai.com",
      category: "Technology",
      duration: 300 * 24 * 60 * 60 // 300 days
    },
    {
      question: "Will Dogecoin reach $1 by end of 2025?",
      imageURI: "https://cryptologos.cc/logos/dogecoin-doge-logo.png",
      category: "Crypto",
      duration: 365 * 24 * 60 * 60 // 1 year
    },
    {
      question: "Will Nvidia stock price exceed $1000 in 2025?",
      imageURI: "https://logo.clearbit.com/nvidia.com",
      category: "Stocks",
      duration: 180 * 24 * 60 * 60 // 180 days
    }
  ];

  for (let i = 0; i < syntheticEvents.length; i++) {
    const event = syntheticEvents[i];
    console.log(`Creating event ${i + 1}/${syntheticEvents.length}: ${event.question}`);

    // Assign different oracles to different events for demonstration
    // Events 0-3: oracle1, Events 4-7: oracle2, Events 8+: owner
    let oracleAddress;
    if (i < 4) {
      oracleAddress = oracle1.address;
    } else if (i < 8) {
      oracleAddress = oracle2.address;
    } else {
      oracleAddress = deployer.address;
    }

    const tx = await predictionMarket.createBettingEvent(
      event.question,
      event.imageURI,
      event.category,
      event.duration,
      oracleAddress // Oracle address (event-specific)
    );
    await tx.wait();
    console.log(`Event ${i + 1} created successfully! (Oracle: ${oracleAddress.substring(0, 10)}...)`);
  }

  console.log(`\nAll ${syntheticEvents.length} betting events created!\n`);
  console.log("Deployment complete!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
