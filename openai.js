(function () {
	const BASE_URL = 'https://api.openai.com/v1';

	function assertApiKey(apiKey) {
		if (!apiKey || typeof apiKey !== 'string' || !apiKey.startsWith('sk-')) {
			throw new Error('Missing or invalid OpenAI API key.');
		}
	}

	async function chatCompletion(apiKey, systemPrompt, userContent, options = {}) {
		assertApiKey(apiKey);
		const body = {
			model: options.model || 'gpt-4o',
			messages: [
				{ role: 'system', content: systemPrompt },
				{ role: 'user', content: userContent }
			],
			temperature: options.temperature ?? 0.7,
			max_tokens: options.max_tokens ?? 300
		};

		const res = await fetch(`${BASE_URL}/chat/completions`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'Authorization': `Bearer ${apiKey}`
			},
			body: JSON.stringify(body)
		});

		if (!res.ok) {
			const text = await res.text().catch(() => '');
			throw new Error(`OpenAI chat error (${res.status}): ${text}`);
		}
		const data = await res.json();
		const content = data?.choices?.[0]?.message?.content?.trim();
		if (!content) throw new Error('No content in OpenAI response');
		return content;
	}

	async function textToSpeech(apiKey, text, opts = {}) {
		assertApiKey(apiKey);
		const model = opts.model || 'tts-1';
		const voice = opts.voice || 'alloy';
		const format = opts.format || 'mp3';

		const res = await fetch(`${BASE_URL}/audio/speech`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'Authorization': `Bearer ${apiKey}`
			},
			body: JSON.stringify({
				model,
				input: text,
				voice,
				format
			})
		});

		if (!res.ok) {
			const txt = await res.text().catch(() => '');
			throw new Error(`OpenAI TTS error (${res.status}): ${txt}`);
		}
		const blob = await res.blob();
		return blob;
	}

	window.OpenAIClient = {
		chatCompletion,
		textToSpeech
	};
})();

