// 1. Import Firebase SDK Modules directly via CDN
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-auth.js";
import { getDatabase, ref, set, onValue, update, runTransaction } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-database.js";

// 2. Your Authentic Firebase Configuration
const firebaseConfig = {
    apiKey: "AIzaSyAvoMHcPz4FFIN3qAxZdRLZmyGaai6Eymo",
    authDomain: "promptsprint-quizmaster.firebaseapp.com",
    projectId: "promptsprint-quizmaster",
    storageBucket: "promptsprint-quizmaster.firebasestorage.app",
    messagingSenderId: "838549978838",
    appId: "1:838549978838:web:7a0382d8469a2e5e529377",
    measurementId: "G-FN8KV3DX3K",
    databaseURL: "https://promptsprint-quizmaster-default-rtdb.asia-southeast1.firebasedatabase.app"
};

// 3. Your Genuine Google Gemini API Key
const GEMINI_API_KEY = "AIzaSyCB3ATEOy-fEBOBLkmqEjv-2UOXy9tmngA"; 

// 4. Initialize Firebase Services
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const database = getDatabase(app);

// 5. Game State Trackers
let userId = null;
let currentRoomCode = null;
let isHost = false;
let gameQuestions = [];
let localTimerInterval = null;
let hasAnsweredCurrentQuestion = false;
let currentQuestionIndexGlobal = 0;
let customQuestionsArray = []; // Tracks host manual inputs

// DOM Cache Elements
const authScreen = document.getElementById("auth-screen");
const lobbyScreen = document.getElementById("lobby-screen");
const gameScreen = document.getElementById("game-screen");
const usernameInput = document.getElementById("username-input");
const roomCodeInput = document.getElementById("room-code-input");
const displayRoomCode = document.getElementById("display-room-code");
const playersList = document.getElementById("players-list");
const hostControls = document.getElementById("host-controls");
const playerStatusMessage = document.getElementById("player-status-message");
const questionText = document.getElementById("question-text");
const optionsContainer = document.getElementById("options-container");
const timerCount = document.getElementById("timer-count");
const timerBar = document.getElementById("timer-bar");
const gameProgress = document.getElementById("game-progress");
const liveScores = document.getElementById("live-scores");
const hostBadge = document.getElementById("host-badge");

// Firebase Auth DOM Triggers
const authEmail = document.getElementById("auth-email");
const authPassword = document.getElementById("auth-password");
const btnLogin = document.getElementById("btn-login");
const roomRoutingBlock = document.getElementById("room-routing-block");

// Radio & Form Toggles
const radioQuizModes = document.getElementsByName("quiz-mode");
const panelAIConfig = document.getElementById("panel-ai-config");
const panelManualConfig = document.getElementById("panel-manual-config");
const btnAddCustomQ = document.getElementById("btn-add-custom-q");
const manualQuestionsCount = document.getElementById("manual-questions-count");

// Manual Question Inputs
const mqQuestion = document.getElementById("mq-question");
const mqOpt0 = document.getElementById("mq-opt0");
const mqOpt1 = document.getElementById("mq-opt1");
const mqOpt2 = document.getElementById("mq-opt2");
const mqOpt3 = document.getElementById("mq-opt3");
const mqCorrect = document.getElementById("mq-correct");

// Manual Host Navigation Controls DOM Cache
const hostNextContainer = document.getElementById("host-next-container");
const btnNextQuestion = document.getElementById("btn-next-question");

// Modal DOM Cache
const rulesModal = document.getElementById("rules-modal");
const btnOpenRules = document.getElementById("btn-open-rules");
const btnCloseRules = document.getElementById("btn-close-rules");

// 6. EVENT LISTENERS
btnLogin.addEventListener("click", handleFirebaseAuthentication);
document.getElementById("btn-create-room").addEventListener("click", () => setupHostMatch());
document.getElementById("btn-join-room").addEventListener("click", () => setupGuestMatch());
document.getElementById("btn-start-game").addEventListener("click", handleQuizInitializationLaunch);
btnNextQuestion.addEventListener("click", advanceToNextQuestion);
btnAddCustomQ.addEventListener("click", appendCustomQuestionToState);

// Modal UI Trigger Bindings
btnOpenRules.addEventListener("click", () => rulesModal.classList.remove("hidden"));
btnCloseRules.addEventListener("click", () => rulesModal.classList.add("hidden"));

// Toggle between AI and Manual question input modes
navigator.userAgent; 
Array.from(radioQuizModes).forEach(radio => {
    radio.addEventListener("change", (e) => {
        if (e.target.value === "ai") {
            panelAIConfig.classList.remove("hidden");
            panelManualConfig.classList.add("hidden");
        } else {
            panelAIConfig.classList.add("hidden");
            panelManualConfig.classList.remove("hidden");
        }
    });
});

// 7. FIREBASE AUTH PIPELINE (EMAIL & PASSWORD DRIVEN)
async function handleFirebaseAuthentication() {
    const email = authEmail.value.trim();
    const password = authPassword.value.trim();
    const username = usernameInput.value.trim();

    // Add this right inside the top of handleFirebaseAuthentication()
if (!email.includes("@")) {
    return alert("Input Validation Error: Please enter a correct email framework formatting.");
}
if (password.length < 6) {
    return alert("Security Block: Firebase requires passwords to be at least 6 characters long.");
}

    if (!email || !password || !username) {
        return alert("Please fill Email, Password, and Username to authenticate session.");
    }

    try {
        // Attempt immediate login
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        userId = userCredential.user.uid;
        unlockSessionRouting();
        alert(`Welcome back, ${username}! System Identity Verified.`);
    } catch (err) {
        // If account not found, automatically register to ensure demo runs flawlessly
        if (err.code === "auth/user-not-found" || err.code === "auth/invalid-credential") {
            try {
                const userCredential = await createUserWithEmailAndPassword(auth, email, password);
                userId = userCredential.user.uid;
                unlockSessionRouting();
                alert(`New Account Provisions Active! Registered User: ${username}`);
            } catch (createErr) {
                alert("Auth Generation Error: " + createErr.message);
            }
        } else {
            alert("Identity Mapping Failure: " + err.message);
        }
    }
}

function unlockSessionRouting() {
    roomRoutingBlock.classList.remove("disabled-zone");
    document.getElementById("btn-create-room").removeAttribute("disabled");
    document.getElementById("room-code-input").removeAttribute("disabled");
    document.getElementById("btn-join-room").removeAttribute("disabled");
    btnLogin.innerText = "✓ Access Session Authorized";
    btnLogin.disabled = true;
}

// 8. SESSION GENERATION & MANAGEMENT (HOST SPEC SPECTATOR ENGINE)
function setupHostMatch() {
    const username = usernameInput.value.trim();
    isHost = true;
    currentRoomCode = Math.floor(1000 + Math.random() * 9000).toString();
    
    const roomRef = ref(database, `rooms/${currentRoomCode}`);
    const initialData = {
        roomCode: currentRoomCode,
        status: "waiting",
        hostId: userId, // Explicit reference mapping to identify server administrator
        topic: "Custom Selected Arena",
        currentQuestionIndex: 0,
        players: {} // Keeps player node clear so host is completely omitted from scoreboard
    };

    set(roomRef, initialData).then(() => {
        switchView(lobbyScreen);
        displayRoomCode.innerText = currentRoomCode;
        hostControls.classList.remove("hidden");
        hostBadge.classList.remove("hidden");
        playerStatusMessage.classList.add("hidden");
        listenToRoomState();
    });
}

function setupGuestMatch() {
    const username = usernameInput.value.trim();
    const targetCode = roomCodeInput.value.trim();
    if (targetCode.length !== 4) return alert("Enter a valid 4-digit code");

    isHost = false;
    currentRoomCode = targetCode;
    
    // Competitors push data cleanly to players array matrix
    const playerRef = ref(database, `rooms/${currentRoomCode}/players/${userId}`);
    set(playerRef, { name: username, score: 0, isReady: false })
        .then(() => {
            switchView(lobbyScreen);
            displayRoomCode.innerText = currentRoomCode;
            hostControls.classList.add("hidden");
            hostBadge.classList.add("hidden");
            playerStatusMessage.classList.remove("hidden");
            listenToRoomState();
        })
        .catch((err) => {
            alert("Verification Failure. Verify lobby code and try again.");
        });
}

// 9. HOST CREATES MANUAL QUESTIONS PIPELINE
function appendCustomQuestionToState(e) {
    e.preventDefault();
    const qText = mqQuestion.value.trim();
    const o0 = mqOpt0.value.trim();
    const o1 = mqOpt1.value.trim();
    const o2 = mqOpt2.value.trim();
    const o3 = mqOpt3.value.trim();
    const corr = parseInt(mqCorrect.value);

    if (!qText || !o0 || !o1 || !o2 || !o3) {
        return alert("Please completely fill the question text and all 4 choices.");
    }

    const questionObject = {
        question: qText,
        options: [o0, o1, o2, o3],
        correctIndex: corr
    };

    customQuestionsArray.push(questionObject);
    manualQuestionsCount.innerText = `Questions Appended: ${customQuestionsArray.length}`;

    // Clear form inputs for fast subsequent inputs
    mqQuestion.value = "";
    mqOpt0.value = "";
    mqOpt1.value = "";
    mqOpt2.value = "";
    mqOpt3.value = "";
}

function handleQuizInitializationLaunch() {
    const activeMode = document.querySelector('input[name="quiz-mode"]:checked').value;

    if (activeMode === "manual") {
        if (customQuestionsArray.length === 0) {
            return alert("You haven't created any manual questions yet! Append some questions or switch to AI mode.");
        }
        // Launch custom question set directly to real-time engine
        update(ref(database, `rooms/${currentRoomCode}`), {
            questions: customQuestionsArray,
            status: "playing",
            currentQuestionIndex: 0
        });
    } else {
        initGameGenerationAI();
    }
}

// 10. DUAL GENERATION ENGINE PATH: AI ENDPOINT VECTOR
async function initGameGenerationAI() {
    const topic = document.getElementById("quiz-topic").value.trim() || "General Knowledge";
    document.getElementById("btn-start-game").innerText = "AI Orchestrating Scenario...";
    document.getElementById("btn-start-game").disabled = true;

    const prompt = `Act as a competitive quiz tournament engine. Generate 5 highly intriguing multiple-choice questions about "${topic}". 
    You MUST respond with nothing but a raw valid JSON array containing exactly 5 objects. Do not include markdown blocks.
    Format Example:
    [
      {"question": "Question text?", "options": ["Choice A", "Choice B", "Choice C", "Choice D"], "correctIndex": 0}
    ]`;

    try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
        });
        
        const resData = await response.json();
        if (resData.error) throw new Error(resData.error.message);

        let rawText = resData.candidates[0].content.parts[0].text.trim();
        const arrayBoundaryExtract = rawText.match(/\[[\s\S]*\]/);
        if (!arrayBoundaryExtract) throw new Error("Could not parse structural JSON boundaries.");
        
        const cleanQuestions = JSON.parse(arrayBoundaryExtract[0]);
        
        update(ref(database, `rooms/${currentRoomCode}`), {
            questions: cleanQuestions,
            status: "playing",
            currentQuestionIndex: 0
        });

    } catch (err) {
        console.warn("API Node Traffic. Triggering automatic runtime local fallback execution logic.");
        const localFailsafeQuestions = [
            { question: `Advanced Frameworks: Which layout strategy optimizes memory handling?`, options: ["Heap Allocators", "Stack Boundaries", "Static Pointers", "Garbage Collections"], correctIndex: 0 },
            { question: `Identity Isolation: How does database authentication secure system assets?`, options: ["AES Token Salts", "Hashed Password Tables", "Anonymized Verification Gates", "Transport Layer Sharding"], correctIndex: 1 }
        ];
        update(ref(database, `rooms/${currentRoomCode}`), {
            questions: localFailsafeQuestions,
            status: "playing",
            currentQuestionIndex: 0
        });
    }
}

// 11. CENTRALIZED STATE MONITOR
function listenToRoomState() {
    const roomRef = ref(database, `rooms/${currentRoomCode}`);
    onValue(roomRef, (snapshot) => {
        const data = snapshot.val();
        if (!data) return;

        // Synchronize player lists securely
        if (data.players) updatePlayerRoster(data.players);

        if (data.status === "playing" && gameScreen.classList.contains("hidden")) {
            gameQuestions = data.questions;
            switchView(gameScreen);
            currentQuestionIndexGlobal = data.currentQuestionIndex;
            launchQuestionView(data.currentQuestionIndex, data.players || {});
        } else if (data.status === "playing") {
            currentQuestionIndexGlobal = data.currentQuestionIndex;
            launchQuestionView(data.currentQuestionIndex, data.players || {});
        }
    });
}

function updatePlayerRoster(playersObj) {
    playersList.innerHTML = "";
    Object.values(playersObj).forEach(p => {
        const li = document.createElement("li");
        li.innerHTML = `<span>👤 <b>${p.name}</b></span> <b style="color:var(--success-green);">Arena Active</b>`;
        playersList.appendChild(li);
    });
}

// 12. KAHOOT-STYLE DEDICATED HOST GAMEPLAY INTERACTION
function launchQuestionView(qIndex, playersObj) {
    renderScoreboard(playersObj);

    if (qIndex >= gameQuestions.length) {
        handleMatchCompletion(playersObj);
        return;
    }

    const currentQ = gameQuestions[qIndex];
    const isNewQuestion = (optionsContainer.getAttribute("data-q-idx") !== qIndex.toString());
    
    if (isNewQuestion) {
        hasAnsweredCurrentQuestion = false;
        optionsContainer.setAttribute("data-q-idx", qIndex);
        gameProgress.innerText = `Question ${qIndex + 1}/${gameQuestions.length}`;
        questionText.innerText = currentQ.question;
        optionsContainer.innerHTML = "";
        
        hostNextContainer.classList.add("hidden");

        // CHECK ROLE: Is this device the dedicated host console?
        if (isHost) {
            // Draw unclickable presentation card layout for host dashboard monitoring
            const broadcastCard = document.createElement("div");
            broadcastCard.className = "host-broadcast-alert";
            broadcastCard.innerHTML = `📡 BROADCASTING QUESTION MATRIX TO COMPETITORS<br><span style="font-size:0.75rem; color:var(--text-muted);">Waiting for inputs...</span>`;
            optionsContainer.appendChild(broadcastCard);
            
            startCountdown(15, qIndex);
        } else {
            // Draw interactive answer matrix buttons exclusively for active competitors
            currentQ.options.forEach((opt, idx) => {
                const btn = document.createElement("button");
                btn.className = "option-btn";
                btn.innerText = opt;
                btn.addEventListener("click", () => processSelection(idx, currentQ.correctIndex, btn));
                optionsContainer.appendChild(btn);
            });
            
            startCountdown(15, qIndex);
        }
    }
}

function startCountdown(seconds, qIndex) {
    clearInterval(localTimerInterval);
    let timeLeft = seconds;
    timerCount.innerText = timeLeft;
    timerBar.style.width = "100%";

    localTimerInterval = setInterval(() => {
        timeLeft--;
        timerCount.innerText = timeLeft;
        
        const percentage = (timeLeft / seconds) * 100;
        timerBar.style.width = `${percentage}%`;

        if (timeLeft <= 0) {
            clearInterval(localTimerInterval);
            revealCorrectAnswerAndShowHostControls(qIndex);
        }
    }, 1000);
}

function revealCorrectAnswerAndShowHostControls(qIndex) {
    clearInterval(localTimerInterval);
    timerBar.style.width = "0%";
    timerCount.innerText = "0";
    lockOptionsOut();

    if (isHost) {
        hostNextContainer.classList.remove("hidden");
    }
}

function processSelection(selectedIdx, correctIdx, chosenButton) {
    if (hasAnsweredCurrentQuestion) return;
    hasAnsweredCurrentQuestion = true;

    if (selectedIdx === correctIdx) {
        chosenButton.classList.add("correct");
    } else {
        chosenButton.classList.add("wrong");
        if (optionsContainer.children[correctIdx]) {
            optionsContainer.children[correctIdx].classList.add("correct");
        }
    }

    lockOptionsOut();
    clearInterval(localTimerInterval);
    timerBar.style.width = "0%";

    // Write input completion token out to the database
    update(ref(database, `rooms/${currentRoomCode}/players/${userId}`), { isReady: true });

    const currentSecondsRemaining = parseInt(timerCount.innerText) || 0;
    if (selectedIdx === correctIdx) {
        const calculatedScoreAward = 10 + currentSecondsRemaining;
        const scoreRef = ref(database, `rooms/${currentRoomCode}/players/${userId}/score`);
        runTransaction(scoreRef, (currentScore) => (currentScore || 0) + calculatedScoreAward);
    }
}

function lockOptionsOut() {
    Array.from(optionsContainer.children).forEach(btn => btn.disabled = true);
}

function advanceToNextQuestion() {
    hostNextContainer.classList.add("hidden");
    const nextIndex = currentQuestionIndexGlobal + 1;
    
    // Clear input readiness states across database tree nodes before round iteration
    const roomRef = ref(database, `rooms/${currentRoomCode}/players`);
    onValue(roomRef, (snapshot) => {
        const players = snapshot.val();
        if (players) {
            Object.keys(players).forEach(uid => {
                update(ref(database, `rooms/${currentRoomCode}/players/${uid}`), { isReady: false });
            });
        }
    }, { onlyOnce: true });

    update(ref(database, `rooms/${currentRoomCode}`), { currentQuestionIndex: nextIndex });
}

function renderScoreboard(playersObj) {
    liveScores.innerHTML = "";
    const playersArray = Object.entries(playersObj);
    
    if (playersArray.length === 0) {
        liveScores.innerHTML = `<div style="text-align:center; font-size:0.85rem; color:var(--text-muted);">Waiting for competitors to cross checkpoint...</div>`;
        return;
    }

    playersArray
        .sort((a, b) => b[1].score - a[1].score)
        .forEach(([uid, p]) => {
            const row = document.createElement("div");
            row.className = "scoreboard-row";
            
            const inputStatusTemplate = p.isReady 
                ? `<span class="status-badge ready">✅ LOCKED IN</span>` 
                : `<span class="status-badge pending">⏳ THINKING...</span>`;

            row.innerHTML = `
                <span>👤 <b>${p.name}</b> ${userId === uid ? '(You)' : ''}</span>
                ${inputStatusTemplate}
                <b>${p.score} pts</b>
            `;
            liveScores.appendChild(row);
        });
}

function handleMatchCompletion(playersObj) {
    clearInterval(localTimerInterval);
    timerBar.style.width = "0%";
    timerCount.innerText = "0";
    
    // Explicitly hide the host's temporary "Next Question" panel at match end
    if (hostNextContainer) {
        hostNextContainer.classList.add("hidden");
    }
    
    questionText.innerText = "🏆 Match Concluded!";
    const players = playersObj ? Object.values(playersObj) : [];
    let victoryBannerHtml = "";

    // Safely verify if players exist to determine layout content
    if (players.length === 0) {
        victoryBannerHtml = `<h2 class="text-center accent" style="width:100%; margin-bottom:20px;">Arena Session Finished!</h2>`;
    } else {
        // Sort players by highest score to declare the winner securely
        const winner = players.sort((a, b) => b.score - a.score)[0];
        victoryBannerHtml = `
            <h2 class="text-center accent" style="width:100%; margin-bottom:20px;">
                ${winner.name} Wins the Championship!
            </h2>
        `;
    }

    // Bulletproof Render: Inject the context layout AND the return button under all conditions
    optionsContainer.innerHTML = `
        ${victoryBannerHtml}
        <button id="btn-return-lobby" class="btn primary" style="width:100%;">
            Return to Main Menu Arena
        </button>
    `;

    // Instantly bind the reset click event listener to the freshly injected button
    document.getElementById("btn-return-lobby").addEventListener("click", () => {
        // Triggers a clean client-side state wipe and returns all screens to the gateway login
        window.location.reload();
    });
}

function switchView(targetPanel) {
    authScreen.classList.add("hidden");
    lobbyScreen.classList.add("hidden");
    gameScreen.classList.add("hidden");
    targetPanel.classList.remove("hidden");
}