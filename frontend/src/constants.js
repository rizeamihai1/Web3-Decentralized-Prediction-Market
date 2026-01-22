import deploymentInfo from './deployment-info.json';

// Adresele contractelor extrase automat din procesul de deploy
export const TOKEN_ADDRESS = deploymentInfo.contracts.BettingToken; 
export const MARKET_ADDRESS = deploymentInfo.contracts.PredictionMarket;

// Chain ID pentru Hardhat Local Network
export const HARDHAT_CHAIN_ID = '31337';

export const PROVIDER_ERROR_MSG = "Te rugăm să te conectezi la rețeaua Localhost (8545) în MetaMask.";