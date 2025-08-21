(function () {
	/**
	 * Lightweight speech output module with OpenAI TTS primary and Web Speech fallback.
	 */
	const audioElement = document.getElementById('ttsAudio');
	let currentUtterance = null;
	let isAudioPlaying = false;

	function stopAudioPlayback() {
		if (audioElement) {
			audioElement.pause();
			audioElement.currentTime = 0;
			isAudioPlaying = false;
		}
	}

	function speakWithSpeechSynthesis(text) {
		return new Promise((resolve, reject) => {
			try {
				window.speechSynthesis.cancel();
				currentUtterance = new SpeechSynthesisUtterance(text);
				currentUtterance.rate = 1.0;
				currentUtterance.pitch = 1.0;
				currentUtterance.volume = 1.0;
				currentUtterance.onend = () => resolve('web-speech');
				currentUtterance.onerror = (e) => reject(e.error || 'speechSynthesis error');
				window.speechSynthesis.speak(currentUtterance);
			} catch (err) {
				reject(err);
			}
		});
	}

	async function speakWithOpenAITTS(apiKey, text, opts = {}) {
		const blob = await window.OpenAIClient.textToSpeech(apiKey, text, opts);
		const objectUrl = URL.createObjectURL(blob);
		return new Promise((resolve, reject) => {
			try {
				stopAudioPlayback();
				audioElement.src = objectUrl;
				isAudioPlaying = true;
				audioElement.onended = () => {
					isAudioPlaying = false;
					URL.revokeObjectURL(objectUrl);
					resolve('openai-tts');
				};
				audioElement.onerror = () => {
					isAudioPlaying = false;
					URL.revokeObjectURL(objectUrl);
					reject('audio playback error');
				};
				audioElement.play().catch(reject);
			} catch (err) {
				reject(err);
			}
		});
	}

	async function speak(text, options = {}) {
		const preferOpenAI = options.preferOpenAI === true;
		const apiKey = options.apiKey;

		if (preferOpenAI && apiKey) {
			try {
				return await speakWithOpenAITTS(apiKey, text, { voice: options.voice || 'alloy', model: options.model || 'tts-1' });
			} catch (_) {
				return await speakWithSpeechSynthesis(text);
			}
		}
		return await speakWithSpeechSynthesis(text);
	}

	function cancel() {
		try { window.speechSynthesis.cancel(); } catch (_) {}
		stopAudioPlayback();
	}

	function isSpeaking() {
		return isAudioPlaying || (window.speechSynthesis && window.speechSynthesis.speaking);
	}

	window.SpeechOutput = { speak, cancel, isSpeaking };
})();

