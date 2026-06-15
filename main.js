const synth = window.speechSynthesis;
const textInput = document.getElementById('text-input');
const voiceSelect = document.getElementById('voice-select');
const speakBtn = document.getElementById('speak-btn');
const downloadBtn = document.getElementById('download-btn');
const avatar = document.querySelector('.avatar');
const face = document.getElementById('face');
const accentBadge = document.getElementById('accent-badge');

const pitchSlider = document.getElementById('pitch');
const pitchValText = document.getElementById('pitch-val');
const speedSlider = document.getElementById('speed');
const speedValText = document.getElementById('speed-val');

let voices = [];
let useFallback = false;
const fallbackAudio = new Audio();

// Accent Profile Customizations (Color & Character badge)
const accentThemes = {
    'en-US': { color: '#4f46e5', badge: 'US English 🇺🇸' },
    'en-GB': { color: '#b91c1c', badge: 'British Accent 🇬🇧' },
    'en-IN': { color: '#d97706', badge: 'Indian Accent 🇮🇳' },
    'en-AU': { color: '#047857', badge: 'Aussie Accent 🇦🇺' },
    'es-ES': { color: '#9333ea', badge: 'Spanish Accent 🇪🇸' },
    'fr-FR': { color: '#0891b2', badge: 'French Accent 🇫🇷' },
    'default': { color: '#334155', badge: 'Standard Voice' }
};

// 1. Populate System-Level TTS Voices
function populateVoiceList() {
    if (!synth) {
        setupFallbackMode();
        return false;
    }

    voices = synth.getVoices();
    if (voices.length === 0) return false; // Still loading

    voiceSelect.innerHTML = '';
    
    voices.forEach((voice) => {
        const option = document.createElement('option');
        option.textContent = `${voice.name} (${voice.lang})`;
        option.setAttribute('data-lang', voice.lang);
        option.setAttribute('data-name', voice.name);
        voiceSelect.appendChild(option);
    });

    useFallback = false;
    updateAvatarPersona();
    return true;
}

// 2. Fallback Cloud TTS System (If offline engine fails to load on WebView)
function setupFallbackMode() {
    useFallback = true;
    voiceSelect.innerHTML = `
        <option value="en-US" selected>US English - Female Accent (Cloud)</option>
        <option value="en-GB">British - Aristocratic Accent (Cloud)</option>
        <option value="en-IN">Indian Standard Accent (Cloud)</option>
        <option value="en-AU">Australian Natural Accent (Cloud)</option>
        <option value="es-ES">Spanish Dialect Accent (Cloud)</option>
        <option value="fr-FR">French Native Accent (Cloud)</option>
    `;
    updateAvatarPersona();
}

// Polling setup for Android devices
if (synth) {
    populateVoiceList();
    if (speechSynthesis.onvoiceschanged !== undefined) {
        speechSynthesis.onvoiceschanged = populateVoiceList;
    }

    let checkCount = 0;
    const loadChecker = setInterval(() => {
        checkCount++;
        if (populateVoiceList() || checkCount > 10) {
            clearInterval(loadChecker);
            if (voices.length === 0) setupFallbackMode();
        }
    }, 300);
} else {
    setupFallbackMode();
}

// 3. Update Avatar Aesthetics based on current accent selection
function updateAvatarPersona() {
    let langCode = 'default';
    
    if (useFallback) {
        langCode = voiceSelect.value;
    } else if (voiceSelect.selectedOptions[0]) {
        langCode = voiceSelect.selectedOptions[0].getAttribute('data-lang');
    }

    // Match theme key
    const matchKey = Object.keys(accentThemes).find(key => langCode.startsWith(key)) || 'default';
    const theme = accentThemes[matchKey];

    // Apply color and text updates
    face.style.fill = theme.color;
    accentBadge.textContent = theme.badge;
}

// 4. Sliders Live Value & Math updates
pitchSlider.addEventListener('input', () => {
    const val = parseFloat(pitchSlider.value);
    if (val === 1) pitchValText.textContent = "Normal";
    else if (val < 1) pitchValText.textContent = `Deep (${val}x)`;
    else pitchValText.textContent = `High Tone (${val}x)`;
});

speedSlider.addEventListener('input', () => {
    const speed = parseFloat(speedSlider.value);
    speedValText.textContent = `${speed}x`;
    
    // Dynamically adjust CSS talking loop speed based on speaking rate
    const cssDuration = 0.25 / speed;
    document.documentElement.style.setProperty('--talk-speed', `${cssDuration}s`);
});

// Detect accent change
voiceSelect.addEventListener('change', updateAvatarPersona);

// 5. Native speech generation
function playNativeSpeech(text) {
    const utterThis = new SpeechSynthesisUtterance(text);
    
    const selectedOptionName = voiceSelect.selectedOptions[0].getAttribute('data-name');
    utterThis.voice = voices.find(voice => voice.name === selectedOptionName);

    // Apply speed and tone configurations directly
    utterThis.pitch = parseFloat(pitchSlider.value);
    utterThis.rate = parseFloat(speedSlider.value);

    utterThis.onstart = () => {
        avatar.classList.add('talking');
        speakBtn.textContent = "Stop";
    };

    utterThis.onend = () => {
        avatar.classList.remove('talking');
        speakBtn.textContent = "Speak & Animate";
    };

    utterThis.onerror = () => {
        avatar.classList.remove('talking');
        speakBtn.textContent = "Speak & Animate";
    };

    synth.speak(utterThis);
}

// 6. Custom Multi-Accent Cloud Synthesis
function playCloudSpeech(text) {
    if (fallbackAudio.src) fallbackAudio.pause();

    const selectedLang = voiceSelect.value;
    
    // Dynamic Cloud Generation API supporting precise language tags
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${selectedLang}&client=tw-ob&q=${encodeURIComponent(text)}`;
    fallbackAudio.src = url;

    // Simulate custom playback rates natively for HTML5 Audio fallback
    fallbackAudio.playbackRate = parseFloat(speedSlider.value);

    fallbackAudio.onplay = () => {
        avatar.classList.add('talking');
        speakBtn.textContent = "Stop";
    };

    fallbackAudio.onended = () => {
        avatar.classList.remove('talking');
        speakBtn.textContent = "Speak & Animate";
    };

    fallbackAudio.onerror = () => {
        alert("Speech Stream offline. Try changing network parameters.");
        avatar.classList.remove('talking');
        speakBtn.textContent = "Speak & Animate";
    };

    fallbackAudio.play().catch(() => {
        alert("Please tap your screen once to allow audio permissions.");
    });
}

// 7. Download Speech as MP3 File
async function downloadSpeech() {
    const text = textInput.value.trim();
    if (!text) {
        alert("Please insert some text to convert and download!");
        return;
    }

    // Google TTS URL allows up to ~200 characters per single request safely
    if (text.length > 200) {
        alert("Text is too long! Please keep download requests under 200 characters.");
        return;
    }

    // Capture visual indicator
    const originalText = downloadBtn.textContent;
    downloadBtn.textContent = "Downloading...";
    downloadBtn.disabled = true;

    // Resolve Language Code parameter
    let langCode = 'en-US'; 
    if (useFallback) {
        langCode = voiceSelect.value;
    } else if (voiceSelect.selectedOptions[0]) {
        const rawLang = voiceSelect.selectedOptions[0].getAttribute('data-lang');
        langCode = rawLang ? rawLang.replace('_', '-') : 'en-US';
    }

    // Create cloud MP3 query request url
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${langCode}&client=tw-ob&q=${encodeURIComponent(text)}`;

    try {
        // Try fetching stream to build blob download link
        const response = await fetch(url);
        if (!response.ok) throw new Error("Could not fetch the cloud audio payload");

        const blob = await response.blob();
        const blobUrl = URL.createObjectURL(blob);

        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = `speech-${langCode}-${Date.now()}.mp3`;
        document.body.appendChild(link);
        link.click();
        
        // Clean memory reference layout
        document.body.removeChild(link);
        URL.revokeObjectURL(blobUrl);

    } catch (err) {
        console.warn("Direct sandbox download failed (likely CORS). Redirecting directly...", err);
        // Fallback: Open file in secondary browser stream directly to bypass strict iframe CORS inside hybrid wrappers
        window.open(url, '_blank');
    } finally {
        downloadBtn.textContent = originalText;
        downloadBtn.disabled = false;
    }
}

// 8. General Speak Logic Switch
function speak() {
    const text = textInput.value.trim();
    if (!text) {
        alert("Please insert some text to speak!");
        return;
    }

    if (synth && synth.speaking) {
        synth.cancel();
        avatar.classList.remove('talking');
        speakBtn.textContent = "Speak & Animate";
        return;
    }

    if (!fallbackAudio.paused) {
        fallbackAudio.pause();
        avatar.classList.remove('talking');
        speakBtn.textContent = "Speak & Animate";
        return;
    }

    if (useFallback) {
        playCloudSpeech(text);
    } else {
        playNativeSpeech(text);
    }
}

speakBtn.addEventListener('click', speak);
downloadBtn.addEventListener('click', downloadSpeech);