// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./BettingMath.sol"; // Importam libraria noastra

contract PredictionMarket is Ownable, ReentrancyGuard {
    // --- State Variables ---

    IERC20 public immutable bettingToken; // Tokenul folosit (ex: PMT)
    uint256 public nextEventId;

    enum EventOutcome {
        PENDING,
        YES,
        NO
    }

    struct BettingEvent {
        uint256 id;
        string question;
        string imageURI;
        string category;
        uint256 endTime; // deadline cand se termina pariurile
        bool resolved;
        EventOutcome outcome;
        address oracle; // Cine decide rezultatul
        // Date financiare
        uint256 totalYesAmount;
        uint256 totalNoAmount;
        uint256 totalYesShares; // Total shares for YES side
        uint256 totalNoShares;  // Total shares for NO side
        uint256 totalLiquidity;
        uint256 participantCount;
    }

    // --- Mappings ---

    // mapping pentru evenimente (pariuri)
    mapping(uint256 => BettingEvent) public bettingEvents;

    // mapping pentru pariurile fiecarui utilizator in cadrul fiecarui eveniment
    // eventId => userAddress => outcomeIndex (0=YES, 1=NO) => shares

    mapping(uint256 => mapping(address => mapping(uint256 => uint256)))
        public userBets;

    // Mapping pentru lichiditate: eventId => userAddress => amount
    // adica cat a bagat fiecare user in fiecare eveniment
    mapping(uint256 => mapping(address => uint256)) public liquidityProviders;

    // --- Oracle Management (Enhanced) ---

    // Global authorized oracles - can resolve any event
    mapping(address => bool) public authorizedOracles;

    // Array to keep track of all oracles for enumeration
    address[] public oracleList;

    // Total count of authorized oracles
    uint256 public totalOracles;

    // events:
    event BettingEventCreated(
        uint256 indexed eventId,
        string question,
        uint256 endTime,
        string category
    );
    event LiquidityAdded(
        uint256 indexed eventId,
        address indexed provider,
        uint256 amount
    );
    event BetPlaced(
        uint256 indexed eventId,
        address indexed user,
        uint256 amount,
        bool isYes,
        uint256 shares
    );
    event BettingEventResolved(uint256 indexed eventId, EventOutcome outcome);
    event WinningsClaimed(
        uint256 indexed eventId,
        address indexed user,
        uint256 amount
    );
    event ETHReceived(address indexed sender, uint256 amount);
    event OracleAdded(address indexed oracle, address indexed addedBy);
    event OracleRemoved(address indexed oracle, address indexed removedBy);
    event OracleStatusChanged(
        address indexed oracle,
        bool authorized,
        address indexed changedBy
    );

    // --- Constructor ---

    constructor(address _tokenAddress) Ownable(msg.sender) {
        require(_tokenAddress != address(0), "Invalid token address");
        bettingToken = IERC20(_tokenAddress);

        // Automatically add the owner as the first authorized oracle
        authorizedOracles[msg.sender] = true;
        oracleList.push(msg.sender);
        totalOracles = 1;

        emit OracleAdded(msg.sender, msg.sender);
    }

    // --- Functii Administrative ---

    /**
     * @notice Creeaza un eveniment nou.
     * @dev Doar owner-ul poate crea evenimente momentan.
     */
    function createBettingEvent(
        string memory _question,
        string memory _imageURI,
        string memory _category,
        uint256 _durationSeconds,
        address _oracle
    ) external onlyOwner {
        require(_durationSeconds > 0, "Duration must be positive");

        uint256 currentId = nextEventId;

        // Salvam in mapping-ul bettingEvents
        bettingEvents[currentId] = BettingEvent({
            id: currentId,
            question: _question,
            imageURI: _imageURI,
            category: _category,
            endTime: block.timestamp + _durationSeconds,
            resolved: false,
            outcome: EventOutcome.PENDING,
            oracle: _oracle == address(0) ? msg.sender : _oracle, // Default admin is oracle
            totalYesAmount: 0,
            totalNoAmount: 0,
            totalYesShares: 0,
            totalNoShares: 0,
            totalLiquidity: 0,
            participantCount: 0
        });

        emit BettingEventCreated(
            currentId,
            _question,
            block.timestamp + _durationSeconds,
            _category
        );
        nextEventId++;
    }

    // --- Oracle Management Functions ---

    /**
     * @notice Adauga un nou oracle autorizat
     * @dev Doar owner-ul poate adauga oracles
     * @param _oracle Adresa noului oracle
     */
    function addOracle(address _oracle) external onlyOwner {
        require(_oracle != address(0), "Invalid oracle address");
        require(!authorizedOracles[_oracle], "Oracle already authorized");

        authorizedOracles[_oracle] = true;
        oracleList.push(_oracle);
        totalOracles++;

        emit OracleAdded(_oracle, msg.sender);
        emit OracleStatusChanged(_oracle, true, msg.sender);
    }

    /**
     * @notice Elimina un oracle autorizat
     * @dev Doar owner-ul poate elimina oracles
     * @param _oracle Adresa oracle-ului de eliminat
     */
    function removeOracle(address _oracle) external onlyOwner {
        require(authorizedOracles[_oracle], "Oracle not authorized");
        require(_oracle != owner(), "Cannot remove owner as oracle");
        require(totalOracles > 1, "Cannot remove last oracle");

        authorizedOracles[_oracle] = false;
        totalOracles--;

        // Remove from array (optional - for gas optimization we just mark as false)
        // In production, you might want to implement array removal

        emit OracleRemoved(_oracle, msg.sender);
        emit OracleStatusChanged(_oracle, false, msg.sender);
    }

    /**
     * @notice Verifica daca o adresa este oracle autorizat
     * @param _address Adresa de verificat
     * @return True daca adresa este oracle autorizat
     */
    function isAuthorizedOracle(address _address) external view returns (bool) {
        return authorizedOracles[_address];
    }

    /**
     * @notice Returneaza toti oracle-ii autorizati
     * @return Array cu adresele tuturor oracle-ilor
     */
    function getAuthorizedOracles()
        external
        view
        returns (address[] memory)
    {
        // Filter out removed oracles
        address[] memory activeOracles = new address[](totalOracles);
        uint256 index = 0;

        for (uint256 i = 0; i < oracleList.length; i++) {
            if (authorizedOracles[oracleList[i]]) {
                activeOracles[index] = oracleList[i];
                index++;
            }
        }

        return activeOracles;
    }

    // --- Event Resolution ---

    /**
     * @notice Rezolva evenimentul si seteaza castigatorul.
     */
    function resolveBettingEvent(
        uint256 _eventId,
        EventOutcome _outcome
    ) external {
        BettingEvent storage bettingEvent = bettingEvents[_eventId];

        require(!bettingEvent.resolved, "Already resolved");
        require(block.timestamp >= bettingEvent.endTime, "Event not ended yet");

        // Enhanced authorization: global authorized oracles OR event-specific oracle OR owner
        bool isGlobalOracle = authorizedOracles[msg.sender];
        bool isEventOracle = msg.sender == bettingEvent.oracle;
        bool isOwner = msg.sender == owner();

        require(
            isGlobalOracle || isEventOracle || isOwner,
            "Not authorized to resolve this event"
        );
        require(_outcome != EventOutcome.PENDING, "Outcome cannot be pending");

        bettingEvent.outcome = _outcome;
        bettingEvent.resolved = true;

        emit BettingEventResolved(_eventId, _outcome);
    }

    // --- Functii Utilizator (Core Logic) ---

    /**
     * @notice Adauga lichiditate in pool (devii "Casa").
     */
    function addLiquidity(
        uint256 _eventId,
        uint256 _amount
    ) external nonReentrant {
        require(_amount > 0, "Amount must be > 0");
        BettingEvent storage bettingEvent = bettingEvents[_eventId];
        require(!bettingEvent.resolved, "Event resolved");

        // Transfer tokens from user to contract
        bool success = bettingToken.transferFrom(
            msg.sender,
            address(this),
            _amount
        );
        require(success, "Transfer failed");

        bettingEvent.totalLiquidity += _amount;
        liquidityProviders[_eventId][msg.sender] += _amount;

        emit LiquidityAdded(_eventId, msg.sender, _amount);
    }

    /**
     * @notice Plaseaza un pariu.
     */
    function placeBet(
        uint256 _eventId,
        bool _isYes,
        uint256 _amount
    ) external nonReentrant {
        BettingEvent storage bettingEvent = bettingEvents[_eventId];
        require(!bettingEvent.resolved, "Event resolved");
        require(block.timestamp < bettingEvent.endTime, "Time expired");
        require(_amount > 0, "Amount must be > 0");

        // 1. Transfer bani
        require(
            bettingToken.transferFrom(msg.sender, address(this), _amount),
            "Transfer failed"
        );

        // 2. Calcul Shares folosind Library
        uint256 currentOutcomePool = _isYes
            ? bettingEvent.totalYesAmount
            : bettingEvent.totalNoAmount;
        uint256 oppositePool = _isYes
            ? bettingEvent.totalNoAmount
            : bettingEvent.totalYesAmount;

        // Apel catre librarie
        uint256 shares = BettingMath.calculateShares(
            _amount,
            currentOutcomePool,
            oppositePool
        );

        // 3. Update State
        if (_isYes) {
            bettingEvent.totalYesAmount += _amount;
            bettingEvent.totalYesShares += shares;
            userBets[_eventId][msg.sender][0] += shares; // 0 is YES
        } else {
            bettingEvent.totalNoAmount += _amount;
            bettingEvent.totalNoShares += shares;
            userBets[_eventId][msg.sender][1] += shares; // 1 is NO
        }

        bettingEvent.participantCount++;

        emit BetPlaced(_eventId, msg.sender, _amount, _isYes, shares);
    }

    /**
     * @notice Retragerea castigurilor.
     */
    function claimWinnings(uint256 _eventId) external nonReentrant {
        BettingEvent storage bettingEvent = bettingEvents[_eventId];
        require(bettingEvent.resolved, "Not resolved yet");

        uint256 winningIndex = bettingEvent.outcome == EventOutcome.YES ? 0 : 1;
        uint256 userShares = userBets[_eventId][msg.sender][winningIndex];

        require(userShares > 0, "No winnings");

        // Calculate total winning shares and total pool
        uint256 totalWinningShares = bettingEvent.outcome == EventOutcome.YES
            ? bettingEvent.totalYesShares
            : bettingEvent.totalNoShares;

        uint256 totalPool = bettingEvent.totalYesAmount + bettingEvent.totalNoAmount;

        // Calculate payout: (userShares / totalWinningShares) * totalPool
        uint256 payout = (userShares * totalPool) / totalWinningShares;

        // Resetam balanta inainte de transfer (Security best practice)
        userBets[_eventId][msg.sender][winningIndex] = 0;

        // Verificam daca contractul are fonduri
        require(
            bettingToken.balanceOf(address(this)) >= payout,
            "Contract insolvency"
        );

        require(bettingToken.transfer(msg.sender, payout), "Transfer failed");

        emit WinningsClaimed(_eventId, msg.sender, payout);
    }

    // --- Functii pentru ETH ---

    receive() external payable {
        emit ETHReceived(msg.sender, msg.value);
    }

    function withdrawETH() external onlyOwner {
        uint256 balance = address(this).balance;
        require(balance > 0, "No ETH");

        (bool success, ) = payable(owner()).call{value: balance}("");
        require(success, "ETH transfer failed");
    }

    // --- Functii View ---

    function getBetDetails(
        uint256 _eventId,
        address _user
    ) external view returns (uint256 yesShares, uint256 noShares) {
        return (userBets[_eventId][_user][0], userBets[_eventId][_user][1]);
    }
}
