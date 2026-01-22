import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import './OraclePanel.css';

function OraclePanel({ account, marketContract, deploymentInfo }) {
    const [oracles, setOracles] = useState([]);
    const [totalOracles, setTotalOracles] = useState(0);
    const [isOwner, setIsOwner] = useState(false);
    const [loading, setLoading] = useState(false);
    const [newOracleAddress, setNewOracleAddress] = useState('');
    const [status, setStatus] = useState('');

    // Load oracles on mount
    useEffect(() => {
        if (account && marketContract) {
            loadOracles();
            checkIfOwner();
        }
    }, [account, marketContract]);

    const loadOracles = async () => {
        try {
            setLoading(true);
            const oracleList = await marketContract.getAuthorizedOracles();
            const total = await marketContract.totalOracles();

            setOracles(oracleList);
            setTotalOracles(Number(total));
        } catch (err) {
            console.error('Error loading oracles:', err);
        } finally {
            setLoading(false);
        }
    };

    const checkIfOwner = async () => {
        try {
            const owner = await marketContract.owner();
            setIsOwner(owner.toLowerCase() === account.toLowerCase());
        } catch (err) {
            console.error('Error checking owner:', err);
        }
    };

    const handleAddOracle = async () => {
        if (!ethers.isAddress(newOracleAddress)) {
            setStatus('Invalid Ethereum address');
            return;
        }

        try {
            setLoading(true);
            setStatus('Adding oracle...');

            const tx = await marketContract.addOracle(newOracleAddress);
            await tx.wait();

            setStatus('Oracle added successfully!');
            setNewOracleAddress('');
            await loadOracles();

            setTimeout(() => setStatus(''), 3000);
        } catch (err) {
            console.error('Error adding oracle:', err);
            setStatus('Failed to add oracle: ' + (err.reason || err.message));
        } finally {
            setLoading(false);
        }
    };

    const handleRemoveOracle = async (oracleAddress) => {
        if (!window.confirm(`Are you sure you want to remove oracle ${oracleAddress.substring(0, 10)}...?`)) {
            return;
        }

        try {
            setLoading(true);
            setStatus('Removing oracle...');

            const tx = await marketContract.removeOracle(oracleAddress);
            await tx.wait();

            setStatus('Oracle removed successfully!');
            await loadOracles();

            setTimeout(() => setStatus(''), 3000);
        } catch (err) {
            console.error('Error removing oracle:', err);
            setStatus('Failed to remove oracle: ' + (err.reason || err.message));
        } finally {
            setLoading(false);
        }
    };

    const checkOracleStatus = async (address) => {
        try {
            const isAuthorized = await marketContract.isAuthorizedOracle(address);
            return isAuthorized;
        } catch (err) {
            console.error('Error checking oracle status:', err);
            return false;
        }
    };

    if (!account) {
        return null;
    }

    return (
        <div className="oracle-panel">
            <div className="oracle-header">
                <h3>Oracle Management System</h3>
                <div className="oracle-stats">
                    <span className="stat-badge">Total Oracles: {totalOracles}</span>
                    {isOwner && <span className="owner-badge">Owner</span>}
                </div>
            </div>

            {status && (
                <div className={`oracle-status ${status.includes('successfully') ? 'success' : 'error'}`}>
                    {status}
                </div>
            )}

            <div className="oracle-info-box">
                <h4>What are Oracles?</h4>
                <p>
                    Oracles are trusted addresses authorized to resolve betting events.
                    They verify real-world outcomes (like "Did Bitcoin reach $100k?") and
                    update the blockchain accordingly.
                </p>
                <div className="oracle-types">
                    <div className="oracle-type-item">
                        <strong>Global Oracles:</strong> Can resolve ANY event
                    </div>
                    <div className="oracle-type-item">
                        <strong>Event-Specific Oracles:</strong> Assigned to specific events
                    </div>
                </div>
            </div>

            <div className="oracle-list-section">
                <h4>Authorized Oracles</h4>
                {loading && oracles.length === 0 ? (
                    <p className="loading-text">Loading oracles...</p>
                ) : oracles.length === 0 ? (
                    <p className="no-oracles">No oracles found</p>
                ) : (
                    <div className="oracle-list">
                        {oracles.map((oracle, index) => (
                            <div key={index} className="oracle-item">
                                <div className="oracle-info">
                                    <span className="oracle-number">#{index + 1}</span>
                                    <div className="oracle-address-container">
                                        <code className="oracle-address">{oracle}</code>
                                        {oracle.toLowerCase() === account.toLowerCase() && (
                                            <span className="you-badge">YOU</span>
                                        )}
                                        {deploymentInfo?.oracles?.owner?.toLowerCase() === oracle.toLowerCase() && (
                                            <span className="role-badge">Owner</span>
                                        )}
                                        {deploymentInfo?.oracles?.oracle1?.toLowerCase() === oracle.toLowerCase() && (
                                            <span className="role-badge">Oracle 1</span>
                                        )}
                                        {deploymentInfo?.oracles?.oracle2?.toLowerCase() === oracle.toLowerCase() && (
                                            <span className="role-badge">Oracle 2</span>
                                        )}
                                    </div>
                                </div>
                                {isOwner && oracle.toLowerCase() !== deploymentInfo?.oracles?.owner?.toLowerCase() && (
                                    <button
                                        className="btn-remove-oracle"
                                        onClick={() => handleRemoveOracle(oracle)}
                                        disabled={loading}
                                    >
                                        Remove
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {isOwner && (
                <div className="oracle-add-section">
                    <h4>Add New Oracle</h4>
                    <div className="add-oracle-form">
                        <input
                            type="text"
                            className="oracle-input"
                            placeholder="0x... (Ethereum address)"
                            value={newOracleAddress}
                            onChange={(e) => setNewOracleAddress(e.target.value)}
                            disabled={loading}
                        />
                        <button
                            className="btn-add-oracle"
                            onClick={handleAddOracle}
                            disabled={loading || !newOracleAddress}
                        >
                            Add Oracle
                        </button>
                    </div>
                    <p className="add-oracle-hint">
                        Tip: Only add trusted addresses. Oracles can resolve all events!
                    </p>
                </div>
            )}

            {!isOwner && (
                <div className="not-owner-message">
                    <p>Only the contract owner can manage oracles</p>
                </div>
            )}
        </div>
    );
}

export default OraclePanel;
