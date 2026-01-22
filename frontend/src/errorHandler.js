/**
 * Comprehensive Error Handler for Web3 Transactions
 * Cerință Opțională: Control al stării tranzacțiilor (tratare excepții)
 */

export const ERROR_TYPES = {
    USER_REJECTED: 'USER_REJECTED',
    INSUFFICIENT_FUNDS: 'INSUFFICIENT_FUNDS',
    GAS_LIMIT_EXCEEDED: 'GAS_LIMIT_EXCEEDED',
    CONTRACT_REVERT: 'CONTRACT_REVERT',
    NETWORK_ERROR: 'NETWORK_ERROR',
    TIMEOUT: 'TIMEOUT',
    INVALID_PARAMS: 'INVALID_PARAMS',
    UNKNOWN: 'UNKNOWN'
};

export const ERROR_MESSAGES = {
    USER_REJECTED: 'Ai anulat tranzacția în MetaMask.',
    INSUFFICIENT_FUNDS: 'Fonduri insuficiente pentru această tranzacție.',
    GAS_LIMIT_EXCEEDED: 'Limita de gaz a fost depășită. Încearcă să crești gas limit.',
    CONTRACT_REVERT: 'Tranzacția a fost respinsă de contract.',
    NETWORK_ERROR: 'Eroare de rețea. Verifică conexiunea.',
    TIMEOUT: 'Tranzacția a expirat. Încearcă din nou.',
    INVALID_PARAMS: 'Parametri invalizi pentru tranzacție.',
    UNKNOWN: 'Eroare necunoscută. Verifică consola.'
};

/**
 * Analizează și categorisează erorile Web3
 * @param {Error} error - Eroarea de la ethers.js
 * @returns {Object} - Obiect cu tipul erorii și mesajul detaliat
 */
export function handleTransactionError(error) {
    console.error('Transaction Error Details:', error);

    let errorType = ERROR_TYPES.UNKNOWN;
    let userMessage = '';
    let technicalDetails = '';

    // 1. User rejected the transaction
    if (error.code === 'ACTION_REJECTED' || error.code === 4001) {
        errorType = ERROR_TYPES.USER_REJECTED;
        userMessage = ERROR_MESSAGES.USER_REJECTED;
        technicalDetails = 'User denied transaction signature';
    }

    // 2. Insufficient funds
    else if (
        error.code === 'INSUFFICIENT_FUNDS' ||
        error.message?.includes('insufficient funds') ||
        error.message?.includes('exceeds balance')
    ) {
        errorType = ERROR_TYPES.INSUFFICIENT_FUNDS;
        userMessage = ERROR_MESSAGES.INSUFFICIENT_FUNDS;
        technicalDetails = error.message || 'Insufficient ETH or tokens';
    }

    // 3. Gas limit exceeded
    else if (
        error.message?.includes('gas required exceeds') ||
        error.message?.includes('out of gas') ||
        error.code === 'UNPREDICTABLE_GAS_LIMIT'
    ) {
        errorType = ERROR_TYPES.GAS_LIMIT_EXCEEDED;
        userMessage = ERROR_MESSAGES.GAS_LIMIT_EXCEEDED;
        technicalDetails = error.message || 'Gas estimation failed';
    }

    // 4. Contract revert with custom error
    else if (
        error.code === 'CALL_EXCEPTION' ||
        error.message?.includes('revert') ||
        error.reason
    ) {
        errorType = ERROR_TYPES.CONTRACT_REVERT;
        // Extract the revert reason if available
        const reason = error.reason || error.error?.message || 'Unknown reason';
        userMessage = `${ERROR_MESSAGES.CONTRACT_REVERT}\nMotiv: ${reason}`;
        technicalDetails = error.reason || error.message || 'Contract execution reverted';
    }

    // 5. Network errors (connection issues, wrong network, etc.)
    else if (
        error.code === 'NETWORK_ERROR' ||
        error.message?.includes('network') ||
        error.message?.includes('timeout')
    ) {
        errorType = ERROR_TYPES.NETWORK_ERROR;
        userMessage = ERROR_MESSAGES.NETWORK_ERROR;
        technicalDetails = error.message || 'Network connection issue';
    }

    // 6. Timeout errors
    else if (
        error.code === 'TIMEOUT' ||
        error.message?.includes('timeout')
    ) {
        errorType = ERROR_TYPES.TIMEOUT;
        userMessage = ERROR_MESSAGES.TIMEOUT;
        technicalDetails = 'Transaction timed out';
    }

    // 7. Invalid parameters
    else if (
        error.code === 'INVALID_ARGUMENT' ||
        error.message?.includes('invalid')
    ) {
        errorType = ERROR_TYPES.INVALID_PARAMS;
        userMessage = ERROR_MESSAGES.INVALID_PARAMS;
        technicalDetails = error.message || 'Invalid function arguments';
    }

    // 8. Unknown errors
    else {
        errorType = ERROR_TYPES.UNKNOWN;
        userMessage = ERROR_MESSAGES.UNKNOWN;
        technicalDetails = error.message || 'Unexpected error occurred';
    }

    return {
        type: errorType,
        userMessage,
        technicalDetails,
        originalError: error
    };
}

/**
 * Helper pentru retry logic
 * @param {Function} fn - Funcția de executat
 * @param {number} retries - Numărul de încercări
 * @param {number} delay - Delay între încercări (ms)
 */
export async function retryTransaction(fn, retries = 3, delay = 2000) {
    for (let i = 0; i < retries; i++) {
        try {
            return await fn();
        } catch (error) {
            const errorInfo = handleTransactionError(error);

            // Don't retry if user rejected or insufficient funds
            if (
                errorInfo.type === ERROR_TYPES.USER_REJECTED ||
                errorInfo.type === ERROR_TYPES.INSUFFICIENT_FUNDS
            ) {
                throw error;
            }

            // Last attempt, throw error
            if (i === retries - 1) {
                throw error;
            }

            console.log(`Retry attempt ${i + 1}/${retries}...`);
            await new Promise(resolve => setTimeout(resolve, delay));
        }
    }
}

/**
 * Format error pentru display în UI
 * @param {Object} errorInfo - Rezultatul de la handleTransactionError
 * @returns {string} - Mesaj formatat pentru utilizator
 */
export function formatErrorForDisplay(errorInfo) {
    return `${errorInfo.userMessage}\n\n🔍 Detalii tehnice: ${errorInfo.technicalDetails}`;
}
