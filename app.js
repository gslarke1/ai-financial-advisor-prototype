(function () {
	const elements = {
		micButton: document.getElementById('micBtn'),
		status: document.getElementById('status'),
		userTranscript: document.getElementById('userTranscript'),
		aiResponse: document.getElementById('aiResponse'),
		audio: document.getElementById('ttsAudio'),
		apiKeyInput: document.getElementById('apiKey'),
		saveKeyBtn: document.getElementById('saveKeyBtn')
	};

	const storageKey = 'openai_api_key';

	function loadApiKeyFromStorage() {
		try {
			const stored = localStorage.getItem(storageKey);
			if (stored) {
				elements.apiKeyInput.value = stored;
			}
		} catch (_) {}
	}

	function saveApiKeyToStorage() {
		const key = elements.apiKeyInput.value.trim();
		if (!key) return;
		localStorage.setItem(storageKey, key);
		setStatus('API key saved');
	}

	function getApiKey() {
		return elements.apiKeyInput.value.trim();
	}

	function setStatus(text) {
		elements.status.textContent = text;
	}

	function setMicRecordingState(isRecording) {
		if (isRecording) {
			elements.micButton.classList.add('recording');
			elements.micButton.setAttribute('aria-pressed', 'true');
			elements.micButton.querySelector('.mic-label').textContent = 'Stop';
		} else {
			elements.micButton.classList.remove('recording');
			elements.micButton.setAttribute('aria-pressed', 'false');
			elements.micButton.querySelector('.mic-label').textContent = 'Start';
		}
	}

	const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
	let recognition = null;
	let isListening = false;
	let interimText = '';
	let finalText = '';

	function ensureRecognition() {
		if (!Recognition) {
			setStatus('Speech recognition not supported in this browser.');
			elements.micButton.disabled = true;
			return null;
		}
		if (!recognition) {
			recognition = new Recognition();
			recognition.lang = 'en-US';
			recognition.continuous = false;
			recognition.interimResults = true;

			recognition.onstart = () => {
				isListening = true;
				finalText = '';
				interimText = '';
				setStatus('Listening...');
				setMicRecordingState(true);
			};

			recognition.onresult = (event) => {
				let interimAggregate = '';
				for (let i = event.resultIndex; i < event.results.length; i++) {
					const res = event.results[i];
					const transcript = res[0].transcript;
					if (res.isFinal) {
						finalText += transcript;
					} else {
						interimAggregate += transcript;
					}
				}
				interimText = interimAggregate;
				elements.userTranscript.textContent = finalText || interimText || '';
			};

			recognition.onerror = (event) => {
				isListening = false;
				setMicRecordingState(false);
				setStatus(`Mic error: ${event.error || 'unknown'}`);
			};

			recognition.onend = () => {
				if (!isListening) {
					setMicRecordingState(false);
					return;
				}
				isListening = false;
				setMicRecordingState(false);
				const transcript = (finalText || interimText || '').trim();
				if (transcript) {
					handleUserTranscript(transcript);
				} else {
					setStatus('No speech detected.');
				}
			};
		}
		return recognition;
	}

	async function handleUserTranscript(transcript) {
		elements.userTranscript.textContent = transcript;
		const apiKey = getApiKey();
		if (!apiKey) {
			setStatus('Add your API key to proceed.');
			return;
		}
		try {
			setStatus('Thinking...');
			elements.micButton.disabled = true;
			const response = await window.OpenAIClient.chatCompletion(apiKey, window.CONFIG.SYSTEM_PROMPT, transcript, {
				model: 'gpt-4o',
				temperature: 0.6,
				max_tokens: 220
			});
			elements.aiResponse.textContent = response;
			setStatus('Speaking...');
			await window.SpeechOutput.speak(response, { apiKey, preferOpenAI: true, voice: 'alloy' });
			setStatus('Idle');
		} catch (err) {
			setStatus('Error generating or speaking response');
			console.error(err);
		} finally {
			elements.micButton.disabled = false;
		}
	}

	function toggleMic() {
		const rec = ensureRecognition();
		if (!rec) return;
		if (!isListening) {
			try {
				rec.start();
			} catch (_) {}
		} else {
			try {
				isListening = false;
				rec.stop();
			} catch (_) {}
		}
	}

	function bindEvents() {
		elements.micButton.addEventListener('click', () => {
			if (window.SpeechOutput.isSpeaking()) {
				window.SpeechOutput.cancel();
			}
			toggleMic();
		});
		elements.saveKeyBtn.addEventListener('click', saveApiKeyToStorage);
		window.addEventListener('beforeunload', () => {
			try { if (recognition && isListening) recognition.stop(); } catch (_) {}
			try { window.SpeechOutput.cancel(); } catch (_) {}
		});
	}

	function init() {
		loadApiKeyFromStorage();
		ensureRecognition();
		bindEvents();
		setStatus('Idle');
	}

	document.addEventListener('DOMContentLoaded', init);
})();

