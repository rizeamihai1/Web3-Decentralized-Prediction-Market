import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import './App.css';

// Import utilities
import { handleTransactionError, formatErrorForDisplay } from './errorHandler';

// Import components
import OraclePanel from './OraclePanel';

// Import contract data
import deploymentInfo from './deployment-info.json';
import TokenABI from './abi/BettingToken.json';
import MarketABI from './abi/PredictionMarket.json';

function App() {
    const [account, setAccount] = useState(null);
    const [ethBalance, setEthBalance] = useState("0");
    const [tokenBalance, setTokenBalance] = useState("0");
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState("");
    const [history, setHistory] = useState([]);

    // NEW: State for dynamic events
    const [events, setEvents] = useState([]);
    const [loadingEvents, setLoadingEvents] = useState(false);
    const [selectedCategory, setSelectedCategory] = useState("All");

    // NEW: State for market contract instance (for OraclePanel)
    const [marketContract, setMarketContract] = useState(null);
    const [showOraclePanel, setShowOraclePanel] = useState(false);

    // NEW: State for bet multiplier (1x to 1000x)
    const [betMultiplier, setBetMultiplier] = useState(10);

    // NEW: State for insufficient funds popup
    const [showInsufficientFundsPopup, setShowInsufficientFundsPopup] = useState(false);
    const [insufficientFundsDetails, setInsufficientFundsDetails] = useState({ needed: 0, current: 0 });

    // NEW: State for owner creating events
    const [isOwner, setIsOwner] = useState(false);
    const [showCreateEventForm, setShowCreateEventForm] = useState(false);
    const [newEventForm, setNewEventForm] = useState({
        question: '',
        imageURI: '',
        category: 'Crypto',
        durationDays: 30,
        durationHours: 0,
        durationMinutes: 0,
        oracleAddress: ''
    });

    // NEW: State for countdown timer and oracle resolution
    const [currentTime, setCurrentTime] = useState(Math.floor(Date.now() / 1000));
    const [isOracle, setIsOracle] = useState(false);
    const [showResolveModal, setShowResolveModal] = useState(false);
    const [eventToResolve, setEventToResolve] = useState(null);

    // --- 1. Conectare Portofel (Cerință Obligatorie: Web3 Provider & Info Cont) ---
    const connectWallet = async () => {
        if (!window.ethereum) return alert("Instalează MetaMask!");

        try {
            setLoading(true);
            setStatus("Se conectează la portofel...");

            const accounts = await window.ethereum.request({
                method: 'eth_requestAccounts'
            });

            const provider = new ethers.BrowserProvider(window.ethereum);
            const signer = await provider.getSigner();
            const address = accounts[0];
            const balance = await provider.getBalance(address);

            setAccount(address);
            setEthBalance(ethers.formatEther(balance));
            setStatus("Portofel conectat cu succes!");

            await updateBalances(signer, address);

            // Initialize market contract for Oracle Panel
            const market = new ethers.Contract(
                deploymentInfo.contracts.PredictionMarket,
                MarketABI.abi,
                signer
            );
            setMarketContract(market);

            // Check if user is owner
            const owner = await market.owner();
            setIsOwner(address.toLowerCase() === owner.toLowerCase());

            // Check if user is an authorized oracle
            const oracleStatus = await market.isAuthorizedOracle(address);
            setIsOracle(oracleStatus);

            // Clear status after 3 seconds
            setTimeout(() => setStatus(""), 3000);
        } catch (err) {
            // Comprehensive error handling
            const errorInfo = handleTransactionError(err);
            console.error("Eroare la conectare:", errorInfo);
            setStatus(errorInfo.userMessage);
        } finally {
            setLoading(false);
        }
    };

    const updateBalances = async (signer, address) => {
        try {
            const tokenContract = new ethers.Contract(
                deploymentInfo.contracts.BettingToken,
                TokenABI.abi,
                signer
            );
            const balance = await tokenContract.balanceOf(address);
            setTokenBalance(ethers.formatUnits(balance, 18));
        } catch (err) {
            const errorInfo = handleTransactionError(err);
            console.error("Eroare la update balances:", errorInfo);
        }
    };

    // --- 2. Faucet cu Error Handling Îmbunătățit ---
    const handleFaucet = async () => {
        if (!account) return;

        try {
            setLoading(true);
            setStatus("Se solicită tokeni PMT (Mint)...");

            const provider = new ethers.BrowserProvider(window.ethereum);
            const signer = await provider.getSigner();

            const tokenContract = new ethers.Contract(
                deploymentInfo.contracts.BettingToken,
                TokenABI.abi,
                signer
            );

            // Gas estimation
            setStatus("Estimare cost gaz...");
            const gasEstimate = await tokenContract.mint.estimateGas(
                account,
                ethers.parseUnits("100", 18)
            );
            console.log("Gas estimat pentru mint:", gasEstimate.toString());

            // Execute transaction
            setStatus("Confirmare în MetaMask...");
            const tx = await tokenContract.mint(
                account,
                ethers.parseUnits("100", 18),
                { gasLimit: (gasEstimate * 120n) / 100n }
            );

            setStatus("Se procesează tranzacția...");
            const receipt = await tx.wait();

            // Success
            console.log("Transaction receipt:", receipt);
            setStatus("Succes! Ai primit 100 PMT.");
            await updateBalances(signer, account);

            setTimeout(() => setStatus(""), 3000);
        } catch (err) {
            // Comprehensive error handling (Cerință Opțională)
            const errorInfo = handleTransactionError(err);
            console.error("Faucet error:", errorInfo);
            setStatus(errorInfo.userMessage);

            // Display detailed error in console for debugging
            console.log("Technical details:", errorInfo.technicalDetails);
        } finally {
            setLoading(false);
        }
    };

    // --- 3. Place Bet cu Error Handling Complet ---
    const handlePlaceBet = async (eventId, isYes, amount) => {
        if (!account) {
            setStatus("Conectează-te mai întâi la MetaMask!");
            return;
        }

        try {
            setLoading(true);
            const provider = new ethers.BrowserProvider(window.ethereum);
            const signer = await provider.getSigner();

            const token = new ethers.Contract(
                deploymentInfo.contracts.BettingToken,
                TokenABI.abi,
                signer
            );
            const market = new ethers.Contract(
                deploymentInfo.contracts.PredictionMarket,
                MarketABI.abi,
                signer
            );
            const parsedAmount = ethers.parseUnits(amount, 18);

            // Step 1: Check token balance
            const balance = await token.balanceOf(account);
            if (balance < parsedAmount) {
                setInsufficientFundsDetails({
                    needed: amount,
                    current: ethers.formatUnits(balance, 18)
                });
                setShowInsufficientFundsPopup(true);
                setLoading(false);
                return;
            }

            // Step 2: Check and approve
            setStatus("Verificare permisiuni token...");
            const allowance = await token.allowance(account, deploymentInfo.contracts.PredictionMarket);

            if (allowance < parsedAmount) {
                setStatus("Solicitare aprobare tokeni (MetaMask)...");

                // Estimate gas for approval
                const approveGas = await token.approve.estimateGas(
                    deploymentInfo.contracts.PredictionMarket,
                    ethers.MaxUint256
                );

                const approveTx = await token.approve(
                    deploymentInfo.contracts.PredictionMarket,
                    ethers.MaxUint256,
                    { gasLimit: (approveGas * 120n) / 100n }
                );

                setStatus("Se procesează aprobarea...");
                await approveTx.wait();
                setStatus("Aprobare reușită!");
            }

            // Step 3: Estimate gas for bet (Cerință Opțională: Analiza Gas-cost)
            setStatus("Estimare cost gaz pariu...");
            const gasEstimate = await market.placeBet.estimateGas(eventId, isYes, parsedAmount);
            console.log("Gaz estimat pentru pariu:", gasEstimate.toString());
            console.log("Cost estimat:", ethers.formatEther(gasEstimate * 1000000000n), "ETH (la 1 Gwei)");

            // Step 4: Place bet
            setStatus("Confirmare pariu în MetaMask...");
            const tx = await market.placeBet(eventId, isYes, parsedAmount, {
                gasLimit: (gasEstimate * 120n) / 100n // 20% buffer (Cerință Opțională)
            });

            setStatus("Pariul se procesează pe blockchain...");
            const receipt = await tx.wait();

            // Success
            console.log("Bet transaction receipt:", receipt);
            setStatus(`Succes! Pariul de ${amount} PMT pe ${isYes ? 'YES' : 'NO'} a fost plasat.`);
            await updateBalances(signer, account);

            // Reload events to show updated amounts and odds
            await loadEvents();

            setTimeout(() => setStatus(""), 3000);
        } catch (err) {
            // Comprehensive error handling (Cerință Opțională: Control stare tranzacții)
            const errorInfo = handleTransactionError(err);
            console.error("Place bet error:", errorInfo);
            setStatus(errorInfo.userMessage);

            // Log technical details
            console.log("Error type:", errorInfo.type);
            console.log("Technical details:", errorInfo.technicalDetails);
        } finally {
            setLoading(false);
        }
    };

    // --- 3B. Create New Betting Event (Owner Only) ---
    const handleCreateEvent = async () => {
        if (!isOwner) {
            setStatus("Only the owner can create events!");
            return;
        }

        if (!newEventForm.question || !newEventForm.imageURI) {
            setStatus("Please fill in all required fields!");
            return;
        }

        try {
            setLoading(true);
            setStatus("Creating new betting event...");

            const provider = new ethers.BrowserProvider(window.ethereum);
            const signer = await provider.getSigner();

            const market = new ethers.Contract(
                deploymentInfo.contracts.PredictionMarket,
                MarketABI.abi,
                signer
            );

            // Convert days, hours, minutes to seconds
            const durationSeconds =
                (parseInt(newEventForm.durationDays) || 0) * 24 * 60 * 60 +
                (parseInt(newEventForm.durationHours) || 0) * 60 * 60 +
                (parseInt(newEventForm.durationMinutes) || 0) * 60;

            if (durationSeconds <= 0) {
                setStatus("Duration must be greater than 0!");
                setLoading(false);
                return;
            }

            // Use first oracle from deployment info if no oracle specified
            const oracleAddr = newEventForm.oracleAddress || deploymentInfo.oracles.oracle1;

            setStatus("Confirming transaction in MetaMask...");
            const tx = await market.createBettingEvent(
                newEventForm.question,
                newEventForm.imageURI,
                newEventForm.category,
                durationSeconds,
                oracleAddr
            );

            setStatus("Creating event on blockchain...");
            await tx.wait();

            setStatus("Success! Event created.");

            // Reset form
            setNewEventForm({
                question: '',
                imageURI: '',
                category: 'Crypto',
                durationDays: 30,
                durationHours: 0,
                durationMinutes: 0,
                oracleAddress: ''
            });
            setShowCreateEventForm(false);

            // Reload events to show the new one
            await loadEvents();

            setTimeout(() => setStatus(""), 3000);
        } catch (err) {
            const errorInfo = handleTransactionError(err);
            console.error("Create event error:", errorInfo);
            setStatus(errorInfo.userMessage);
        } finally {
            setLoading(false);
        }
    };

    // --- 4. Load Events Dynamically from Blockchain ---
    const loadEvents = async () => {
        try {
            setLoadingEvents(true);
            const provider = new ethers.BrowserProvider(window.ethereum);
            const market = new ethers.Contract(
                deploymentInfo.contracts.PredictionMarket,
                MarketABI.abi,
                provider
            );

            // Get total number of events
            const nextEventId = await market.nextEventId();
            const totalEvents = Number(nextEventId);

            console.log(`Loading ${totalEvents} events from blockchain...`);

            const loadedEvents = [];
            for (let i = 0; i < totalEvents; i++) {
                try {
                    const event = await market.bettingEvents(i);

                    // Format event data
                    const formattedEvent = {
                        id: i,
                        question: event.question,
                        imageURI: event.imageURI,
                        category: event.category,
                        endTime: Number(event.endTime),
                        resolved: event.resolved,
                        outcome: event.outcome,
                        totalYesAmount: ethers.formatUnits(event.totalYesAmount, 18),
                        totalNoAmount: ethers.formatUnits(event.totalNoAmount, 18),
                        totalLiquidity: ethers.formatUnits(event.totalLiquidity, 18),
                        participantCount: Number(event.participantCount)
                    };

                    loadedEvents.push(formattedEvent);
                } catch (err) {
                    console.error(`Error loading event ${i}:`, err);
                }
            }

            setEvents(loadedEvents);
            console.log(`Loaded ${loadedEvents.length} events successfully!`);
        } catch (err) {
            console.error("Error loading events:", err);
            setStatus("Eroare la încărcarea evenimentelor.");
        } finally {
            setLoadingEvents(false);
        }
    };

    // --- 5. Event Listeners (Cerință Opțională: Observer Pattern) ---
    useEffect(() => {
        if (!account) return;

        const provider = new ethers.BrowserProvider(window.ethereum);
        const market = new ethers.Contract(
            deploymentInfo.contracts.PredictionMarket,
            MarketABI.abi,
            provider
        );

        // Listen to BetPlaced events
        market.on("BetPlaced", (eventId, user, amount, isYes, shares) => {
            console.log(`Event detected: User ${user} bet ${ethers.formatUnits(amount, 18)} PMT`);
            if (user.toLowerCase() === account.toLowerCase()) {
                setStatus("Pariul tău a fost confirmat prin Event!");
                setTimeout(() => setStatus(""), 3000);
            }
        });

        return () => market.removeAllListeners();
    }, [account]);

    // --- 6. Load History ---
    useEffect(() => {
        if (!account) return;

        const provider = new ethers.BrowserProvider(window.ethereum);
        const market = new ethers.Contract(
            deploymentInfo.contracts.PredictionMarket,
            MarketABI.abi,
            provider
        );

        const loadHistory = async () => {
            const filter = market.filters.BetPlaced();
            const pastEvents = await market.queryFilter(filter, 0, "latest");

            const formattedPastEvents = pastEvents.map(event => ({
                eventId: Number(event.args[0]),
                user: event.args[1],
                amount: ethers.formatUnits(event.args[2], 18),
                isYes: event.args[3] ? "YES" : "NO",
                shares: event.args[4].toString()
            })).reverse();

            setHistory(formattedPastEvents);

            // Live listener
            market.on("BetPlaced", (eventId, user, amount, isYes, shares) => {
                const newBet = {
                    eventId: Number(eventId),
                    user,
                    amount: ethers.formatUnits(amount, 18),
                    isYes: isYes ? "YES" : "NO",
                    shares: shares.toString()
                };
                setHistory(prev => [newBet, ...prev]);
            });
        };

        loadHistory();

        return () => market.removeAllListeners();
    }, [account]);

    // --- 7. Load events when wallet connects ---
    useEffect(() => {
        if (account) {
            loadEvents();
        }
    }, [account]);

    // --- 7B. Update countdown timer every second ---
    useEffect(() => {
        const interval = setInterval(() => {
            setCurrentTime(Math.floor(Date.now() / 1000));
        }, 1000);

        return () => clearInterval(interval);
    }, []);

    // --- 8. Filter events by category ---
    const categories = ["All", "Crypto", "Politics", "Sports", "Technology", "Stocks", "Economy"];
    const filteredEvents = selectedCategory === "All"
        ? events
        : events.filter(e => e.category === selectedCategory);

    // --- 9. Calculate odds percentage ---
    const calculateOddsPercentage = (yesAmount, noAmount) => {
        const yes = parseFloat(yesAmount);
        const no = parseFloat(noAmount);
        const total = yes + no;

        if (total === 0) return { yes: 50, no: 50 };

        return {
            yes: Math.round((yes / total) * 100),
            no: Math.round((no / total) * 100)
        };
    };

    // --- 10. Format time remaining with full countdown ---
    const formatTimeRemaining = (endTime) => {
        const remaining = endTime - currentTime;

        if (remaining <= 0) return "Expired";

        const days = Math.floor(remaining / (24 * 60 * 60));
        const hours = Math.floor((remaining % (24 * 60 * 60)) / (60 * 60));
        const minutes = Math.floor((remaining % (60 * 60)) / 60);
        const seconds = remaining % 60;

        const parts = [];
        if (days > 0) parts.push(`${days}d`);
        if (hours > 0 || days > 0) parts.push(`${hours}h`);
        if (minutes > 0 || hours > 0 || days > 0) parts.push(`${minutes}m`);
        parts.push(`${seconds}s`);

        return parts.join(' ');
    };

    // --- 11. Resolve Event (Oracle Only) ---
    const handleResolveEvent = async (outcome) => {
        if (!isOracle) {
            setStatus("Only authorized oracles can resolve events!");
            return;
        }

        if (!eventToResolve) return;

        try {
            setLoading(true);
            setStatus("Resolving event...");

            const provider = new ethers.BrowserProvider(window.ethereum);
            const signer = await provider.getSigner();

            const market = new ethers.Contract(
                deploymentInfo.contracts.PredictionMarket,
                MarketABI.abi,
                signer
            );

            // outcome: 1 = YES, 2 = NO
            const outcomeValue = outcome === 'YES' ? 1 : 2;

            setStatus("Confirming resolution in MetaMask...");
            const tx = await market.resolveBettingEvent(eventToResolve.id, outcomeValue);

            setStatus("Processing resolution on blockchain...");
            await tx.wait();

            setStatus(`Success! Event resolved as ${outcome}.`);
            setShowResolveModal(false);
            setEventToResolve(null);

            // Reload events to show updated status
            await loadEvents();

            setTimeout(() => setStatus(""), 3000);
        } catch (err) {
            const errorInfo = handleTransactionError(err);
            console.error("Resolve event error:", errorInfo);
            setStatus(errorInfo.userMessage);
        } finally {
            setLoading(false);
        }
    };

    // --- 12. Claim Winnings ---
    const handleClaimWinnings = async (eventId) => {
        try {
            setLoading(true);
            setStatus("Claiming your winnings...");

            const provider = new ethers.BrowserProvider(window.ethereum);
            const signer = await provider.getSigner();

            const market = new ethers.Contract(
                deploymentInfo.contracts.PredictionMarket,
                MarketABI.abi,
                signer
            );

            setStatus("Confirming claim in MetaMask...");
            const tx = await market.claimWinnings(eventId);

            setStatus("Processing claim on blockchain...");
            const receipt = await tx.wait();

            setStatus("Success! Winnings claimed.");
            await updateBalances(signer, account);

            // Reload events to update UI
            await loadEvents();

            setTimeout(() => setStatus(""), 3000);
        } catch (err) {
            const errorInfo = handleTransactionError(err);
            console.error("Claim winnings error:", errorInfo);
            setStatus(errorInfo.userMessage);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="App">
            <header>
                <h1>Prediction Market</h1>
                <p className="subtitle">Decentralized betting platform powered by Ethereum</p>
            </header>

            {!account ? (
                <div className="connect-section">
                    <button className="btn-connect" onClick={connectWallet} disabled={loading}>
                        {loading ? "Connecting..." : "Connect MetaMask"}
                    </button>
                </div>
            ) : (
                <>
                    <div className="info-card">
                        <div className="account-details">
                            <p className="balance-label">Connected Wallet</p>
                            <p className="address-tag">{account.substring(0, 6)}...{account.substring(38)}</p>
                        </div>
                        <div className="balances">
                            <div className="balance-item">
                                <p className="balance-label">Ethereum</p>
                                <p className="balance-value">{parseFloat(ethBalance).toFixed(4)} ETH</p>
                            </div>
                            <div className="balance-item">
                                <p className="balance-label">PMT Balance</p>
                                <p className="balance-value">{parseFloat(tokenBalance).toFixed(2)} PMT</p>
                            </div>
                        </div>
                    </div>

                    {status && (
                        <div className={`status-bar ${status.includes('Succes') ? 'success' : status.includes('Eroare') ? 'error' : ''}`}>
                            {status}
                        </div>
                    )}

                    <button className="btn-faucet" onClick={handleFaucet} disabled={loading}>
                        Get 100 Free PMT Tokens
                    </button>

                    {/* Bet Multiplier Control */}
                    <div className="multiplier-control">
                        <h3>Bet Amount</h3>
                        <div className="multiplier-display">
                            <span className="multiplier-value">{betMultiplier}x</span>
                            <span className="multiplier-pmt">({betMultiplier} PMT per bet)</span>
                        </div>
                        <div className="multiplier-buttons">
                            <button
                                className={`multiplier-btn ${betMultiplier === 1 ? 'active' : ''}`}
                                onClick={() => setBetMultiplier(1)}
                            >
                                1x
                            </button>
                            <button
                                className={`multiplier-btn ${betMultiplier === 10 ? 'active' : ''}`}
                                onClick={() => setBetMultiplier(10)}
                            >
                                10x
                            </button>
                            <button
                                className={`multiplier-btn ${betMultiplier === 50 ? 'active' : ''}`}
                                onClick={() => setBetMultiplier(50)}
                            >
                                50x
                            </button>
                            <button
                                className={`multiplier-btn ${betMultiplier === 100 ? 'active' : ''}`}
                                onClick={() => setBetMultiplier(100)}
                            >
                                100x
                            </button>
                            <button
                                className={`multiplier-btn ${betMultiplier === 500 ? 'active' : ''}`}
                                onClick={() => setBetMultiplier(500)}
                            >
                                500x
                            </button>
                            <button
                                className={`multiplier-btn ${betMultiplier === 1000 ? 'active' : ''}`}
                                onClick={() => setBetMultiplier(1000)}
                            >
                                1000x
                            </button>
                        </div>
                        <div className="custom-multiplier">
                            <input
                                type="number"
                                min="1"
                                max="1000"
                                value={betMultiplier}
                                onChange={(e) => {
                                    const value = Math.min(1000, Math.max(1, parseInt(e.target.value) || 1));
                                    setBetMultiplier(value);
                                }}
                                placeholder="Custom amount"
                                className="custom-multiplier-input"
                            />
                            <span className="custom-multiplier-label">Custom (1-1000 PMT)</span>
                        </div>
                    </div>

                    {/* Oracle Management Panel Toggle */}
                    <button
                        className="btn-toggle-oracle"
                        onClick={() => setShowOraclePanel(!showOraclePanel)}
                    >
                        {showOraclePanel ? 'Hide Oracle Panel' : 'Show Oracle Panel'}
                    </button>

                    {/* Oracle Panel */}
                    {showOraclePanel && (
                        <OraclePanel
                            account={account}
                            marketContract={marketContract}
                            deploymentInfo={deploymentInfo}
                        />
                    )}

                    {/* Create Event Button (Owner Only) */}
                    {isOwner && (
                        <button
                            className="btn-create-event"
                            onClick={() => setShowCreateEventForm(!showCreateEventForm)}
                        >
                            {showCreateEventForm ? 'Cancel' : 'Create New Event'}
                        </button>
                    )}

                    {/* Create Event Form (Owner Only) */}
                    {isOwner && showCreateEventForm && (
                        <div className="create-event-form">
                            <h3>Create New Betting Event</h3>
                            <div className="form-group">
                                <label>Question *</label>
                                <input
                                    type="text"
                                    placeholder="Will Bitcoin reach $100,000 by 2025?"
                                    value={newEventForm.question}
                                    onChange={(e) => setNewEventForm({ ...newEventForm, question: e.target.value })}
                                    className="form-input"
                                />
                            </div>
                            <div className="form-group">
                                <label>Image URL *</label>
                                <input
                                    type="text"
                                    placeholder="https://cryptologos.cc/logos/bitcoin-btc-logo.png"
                                    value={newEventForm.imageURI}
                                    onChange={(e) => setNewEventForm({ ...newEventForm, imageURI: e.target.value })}
                                    className="form-input"
                                />
                            </div>
                            <div className="form-group">
                                <label>Category</label>
                                <select
                                    value={newEventForm.category}
                                    onChange={(e) => setNewEventForm({ ...newEventForm, category: e.target.value })}
                                    className="form-select"
                                >
                                    <option value="Crypto">Crypto</option>
                                    <option value="Politics">Politics</option>
                                    <option value="Sports">Sports</option>
                                    <option value="Technology">Technology</option>
                                    <option value="Stocks">Stocks</option>
                                    <option value="Economy">Economy</option>
                                </select>
                            </div>
                            <div className="form-group">
                                <label>Duration</label>
                                <div className="duration-inputs">
                                    <div className="duration-field">
                                        <input
                                            type="number"
                                            min="0"
                                            max="365"
                                            value={newEventForm.durationDays}
                                            onChange={(e) => setNewEventForm({ ...newEventForm, durationDays: e.target.value })}
                                            className="form-input-small"
                                            placeholder="0"
                                        />
                                        <span className="duration-label">Days</span>
                                    </div>
                                    <div className="duration-field">
                                        <input
                                            type="number"
                                            min="0"
                                            max="23"
                                            value={newEventForm.durationHours}
                                            onChange={(e) => setNewEventForm({ ...newEventForm, durationHours: e.target.value })}
                                            className="form-input-small"
                                            placeholder="0"
                                        />
                                        <span className="duration-label">Hours</span>
                                    </div>
                                    <div className="duration-field">
                                        <input
                                            type="number"
                                            min="0"
                                            max="59"
                                            value={newEventForm.durationMinutes}
                                            onChange={(e) => setNewEventForm({ ...newEventForm, durationMinutes: e.target.value })}
                                            className="form-input-small"
                                            placeholder="0"
                                        />
                                        <span className="duration-label">Minutes</span>
                                    </div>
                                </div>
                            </div>
                            <div className="form-group">
                                <label>Oracle Address (optional)</label>
                                <input
                                    type="text"
                                    placeholder="Leave empty to use default oracle"
                                    value={newEventForm.oracleAddress}
                                    onChange={(e) => setNewEventForm({ ...newEventForm, oracleAddress: e.target.value })}
                                    className="form-input"
                                />
                                <small className="form-hint">Default: {deploymentInfo.oracles.oracle1}</small>
                            </div>
                            <button
                                className="btn-submit-event"
                                onClick={handleCreateEvent}
                                disabled={loading}
                            >
                                {loading ? 'Creating...' : 'Create Event'}
                            </button>
                        </div>
                    )}

                    {/* Category Filter */}
                    <div className="category-filter">
                        {categories.map(cat => (
                            <button
                                key={cat}
                                className={`category-btn ${selectedCategory === cat ? 'active' : ''}`}
                                onClick={() => setSelectedCategory(cat)}
                            >
                                {cat}
                            </button>
                        ))}
                    </div>

                    {/* Events Grid */}
                    <div className="events-section">
                        <h2>Active Prediction Markets ({filteredEvents.length})</h2>

                        {loadingEvents ? (
                            <p className="loading-text">Loading events from blockchain...</p>
                        ) : filteredEvents.length === 0 ? (
                            <p className="no-events">No events found in this category.</p>
                        ) : (
                            <div className="events-grid">
                                {filteredEvents.map((event) => {
                                    const odds = calculateOddsPercentage(event.totalYesAmount, event.totalNoAmount);
                                    const timeLeft = formatTimeRemaining(event.endTime);
                                    const isExpired = timeLeft === "Expired";

                                    return (
                                        <div key={event.id} className="event-card">
                                            <div className="event-card-header">
                                                <span className="category-badge">{event.category}</span>
                                                <span className={`time-badge ${isExpired ? 'expired' : ''}`}>
                                                    {timeLeft}
                                                </span>
                                            </div>

                                            <h3 className="event-question">{event.question}</h3>

                                            <div className="odds-display">
                                                <div className="odds-bar">
                                                    <div className="odds-yes" style={{ width: `${odds.yes}%` }}>
                                                        {odds.yes}%
                                                    </div>
                                                    <div className="odds-no" style={{ width: `${odds.no}%` }}>
                                                        {odds.no}%
                                                    </div>
                                                </div>
                                                <div className="odds-labels">
                                                    <span className="label-yes">YES: {event.totalYesAmount} PMT</span>
                                                    <span className="label-no">NO: {event.totalNoAmount} PMT</span>
                                                </div>
                                            </div>

                                            <div className="event-stats">
                                                <div className="stat">
                                                    <span className="stat-label">Liquidity:</span>
                                                    <span className="stat-value">{parseFloat(event.totalLiquidity).toFixed(0)} PMT</span>
                                                </div>
                                                <div className="stat">
                                                    <span className="stat-label">Participants:</span>
                                                    <span className="stat-value">{event.participantCount}</span>
                                                </div>
                                            </div>

                                            {!isExpired && (
                                                <div className="event-actions">
                                                    <button
                                                        className="btn-yes"
                                                        disabled={loading}
                                                        onClick={() => handlePlaceBet(event.id, true, betMultiplier.toString())}
                                                    >
                                                        Bet YES ({betMultiplier} PMT)
                                                    </button>
                                                    <button
                                                        className="btn-no"
                                                        disabled={loading}
                                                        onClick={() => handlePlaceBet(event.id, false, betMultiplier.toString())}
                                                    >
                                                        Bet NO ({betMultiplier} PMT)
                                                    </button>
                                                </div>
                                            )}

                                            {isExpired && !event.resolved && (
                                                <>
                                                    <div className="expired-notice">
                                                        This market has expired
                                                    </div>
                                                    {isOracle && (
                                                        <button
                                                            className="btn-resolve"
                                                            disabled={loading}
                                                            onClick={() => {
                                                                setEventToResolve(event);
                                                                setShowResolveModal(true);
                                                            }}
                                                        >
                                                            Resolve Event
                                                        </button>
                                                    )}
                                                </>
                                            )}

                                            {event.resolved && (
                                                <>
                                                    <div className="resolved-notice">
                                                        Resolved: {event.outcome === 1 ? 'YES' : 'NO'} Won
                                                    </div>
                                                    <button
                                                        className="btn-claim"
                                                        disabled={loading}
                                                        onClick={() => handleClaimWinnings(event.id)}
                                                    >
                                                        Claim Winnings
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </>
            )}

            {/* History Section */}
            {account && (
                <div className="history-container">
                    <h3>Recent Activity (Live Events)</h3>
                    {history.length === 0 ? (
                        <p className="no-activity">No activity detected yet...</p>
                    ) : (
                        <ul className="history-list">
                            {history.slice(0, 10).map((bet, index) => (
                                <li key={index} className="history-item">
                                    <strong>{bet.user.substring(0, 6)}...</strong> bet
                                    <strong> {parseFloat(bet.amount).toFixed(2)} PMT </strong> on
                                    <span className={bet.isYes === "YES" ? "text-yes" : "text-no"}> {bet.isYes} </span>
                                    for Event #{bet.eventId}
                                    <span className="shares-info">(Shares: {bet.shares})</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}

            <footer className="footer">
                <p>Built with Ethereum, Solidity & React | Comprehensive Error Handling | Dynamic Events</p>
            </footer>

            {/* Insufficient Funds Popup */}
            {showInsufficientFundsPopup && (
                <div className="popup-overlay" onClick={() => setShowInsufficientFundsPopup(false)}>
                    <div className="popup-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="popup-header">
                            <h3>Insufficient Funds</h3>
                            <button
                                className="popup-close"
                                onClick={() => setShowInsufficientFundsPopup(false)}
                            >
                                x
                            </button>
                        </div>
                        <div className="popup-content">
                            <p className="popup-message">
                                You don't have enough PMT tokens to place this bet.
                            </p>
                            <div className="popup-details">
                                <div className="popup-detail-item">
                                    <span className="popup-label">Required:</span>
                                    <span className="popup-value">{parseFloat(insufficientFundsDetails.needed).toFixed(2)} PMT</span>
                                </div>
                                <div className="popup-detail-item">
                                    <span className="popup-label">Your Balance:</span>
                                    <span className="popup-value popup-value-error">{parseFloat(insufficientFundsDetails.current).toFixed(2)} PMT</span>
                                </div>
                                <div className="popup-detail-item">
                                    <span className="popup-label">Need:</span>
                                    <span className="popup-value popup-value-highlight">
                                        {(parseFloat(insufficientFundsDetails.needed) - parseFloat(insufficientFundsDetails.current)).toFixed(2)} PMT more
                                    </span>
                                </div>
                            </div>
                            <button
                                className="popup-button"
                                onClick={() => {
                                    setShowInsufficientFundsPopup(false);
                                    handleFaucet();
                                }}
                            >
                                Get Free PMT Tokens
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Resolve Event Modal (Oracle Only) */}
            {showResolveModal && eventToResolve && (
                <div className="popup-overlay" onClick={() => setShowResolveModal(false)}>
                    <div className="popup-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="popup-header">
                            <h3>🔮 Resolve Event</h3>
                            <button
                                className="popup-close"
                                onClick={() => setShowResolveModal(false)}
                            >
                                x
                            </button>
                        </div>
                        <div className="popup-content">
                            <p className="popup-message">
                                <strong>{eventToResolve.question}</strong>
                            </p>
                            <p className="resolve-instruction">
                                Select the outcome to resolve this event:
                            </p>
                            <div className="resolve-buttons">
                                <button
                                    className="btn-resolve-yes"
                                    onClick={() => handleResolveEvent('YES')}
                                    disabled={loading}
                                >
                                    YES Won
                                </button>
                                <button
                                    className="btn-resolve-no"
                                    onClick={() => handleResolveEvent('NO')}
                                    disabled={loading}
                                >
                                    NO Won
                                </button>
                            </div>
                            <small className="resolve-warning">
                                This action is permanent and cannot be undone!
                            </small>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default App;
