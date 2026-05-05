import axios from 'axios';

class HuggingFaceService {
  constructor() {
    this.apiKey = import.meta.env.VITE_HUGGINGFACE_API_KEY;
    this.model = import.meta.env.VITE_HUGGINGFACE_MODEL || 'microsoft/DialoGPT-medium';
    this.endpoint = 'https://router.huggingface.co/v1/chat/completions';
  }

  async analyzeSentiment(text) {
    if (!this.apiKey) {
      throw new Error('HuggingFace API key not configured');
    }

    const prompt = `You are a sentiment analysis system.

Task: Analyze the sentiment of the given text and return a JSON response with sentiment and confidence score.

Sentiment categories: positive, negative, neutral

Return ONLY valid JSON in exactly this format:
{"sentiment":"","confidence":0.00}

IMPORTANT: Return ONLY the JSON object. No markdown, no extra text.

TEXT TO ANALYZE:
${text}

JSON:`;

    try {
      const response = await axios.post(
        this.endpoint,
        {
          model: this.model,
          messages: [
            {
              role: 'user',
              content: prompt,
            },
          ],
          temperature: 0.1,
          max_tokens: 100,
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.data?.choices?.[0]?.message) {
        throw new Error('Invalid response structure from HuggingFace');
      }

      let text = response.data.choices[0].message.content || response.data.choices[0].message.reasoning_content || '';
      text = text.trim();

      // Remove markdown code blocks if present
      if (text.startsWith('```')) {
        const lines = text.split('\n');
        lines.shift(); // Remove first line (```)
        lines.pop();    // Remove last line (```)
        text = lines.join('\n');
      }

      // Parse JSON response
      let decoded;
      try {
        decoded = JSON.parse(text);
      } catch (error) {
        // Try to extract JSON from response if it contains extra text
        const start = text.indexOf('{');
        const end = text.lastIndexOf('}');
        if (start !== -1 && end !== -1 && end > start) {
          const maybeJson = text.substring(start, end + 1);
          try {
            decoded = JSON.parse(maybeJson);
          } catch (jsonError) {
            console.error('Failed to parse extracted JSON:', maybeJson);
            throw new Error('Could not parse JSON response');
          }
        } else {
          console.error('No JSON found in response:', text);
          throw new Error('Could not parse JSON response');
        }
      }

      return decoded;
    } catch (error) {
      console.error('HuggingFace API Error:', error);
      // Check if it's a permission error
      if (error.response?.status === 403 || error.message?.includes('permission')) {
        throw new Error('HUGGINGFACE_PERMISSION_ERROR');
      }
      throw new Error(`Sentiment analysis failed: ${error.message}`);
    }
  }

  async summarizeText(text) {
    if (!this.apiKey) {
      throw new Error('HuggingFace API key not configured');
    }

    const prompt = `You are a text summarization system.

Task: Create a concise summary of the given text while preserving the main sentiment and key points.

Guidelines:
- Keep the summary brief but comprehensive
- Maintain the original sentiment/tone
- Focus on the most important information
- Use clear, natural language

Return ONLY valid JSON in exactly this format:
{"summary":"","original_length":0,"summary_length":0}

IMPORTANT: Return ONLY the JSON object. No markdown, no extra text.

TEXT TO SUMMARIZE:
${text}

JSON:`;

    try {
      const response = await axios.post(
        this.endpoint,
        {
          model: this.model,
          messages: [
            {
              role: 'user',
              content: prompt,
            },
          ],
          temperature: 0.3,
          max_tokens: 500,
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.data?.choices?.[0]?.message) {
        throw new Error('Invalid response structure from HuggingFace');
      }

      let text = response.data.choices[0].message.content || response.data.choices[0].message.reasoning_content || '';
      text = text.trim();

      // Remove markdown code blocks if present
      if (text.startsWith('```')) {
        const lines = text.split('\n');
        lines.shift(); // Remove first line (```)
        lines.pop();    // Remove last line (```)
        text = lines.join('\n');
      }

      // Parse JSON response
      let decoded;
      try {
        decoded = JSON.parse(text);
      } catch (error) {
        // Try to extract JSON from response if it contains extra text
        const start = text.indexOf('{');
        const end = text.lastIndexOf('}');
        if (start !== -1 && end !== -1 && end > start) {
          const maybeJson = text.substring(start, end + 1);
          try {
            decoded = JSON.parse(maybeJson);
          } catch (jsonError) {
            console.error('Failed to parse extracted JSON:', maybeJson);
            throw new Error('Could not parse JSON response');
          }
        } else {
          console.error('No JSON found in response:', text);
          throw new Error('Could not parse JSON response');
        }
      }

      return decoded;
    } catch (error) {
      console.error('HuggingFace Summarization API Error:', error);
      // Check if it's a permission error
      if (error.response?.status === 403 || error.message?.includes('permission')) {
        throw new Error('HUGGINGFACE_PERMISSION_ERROR');
      }
      throw new Error(`Text summarization failed: ${error.message}`);
    }
  }

  async bulkAnalyzeSentiments(texts) {
    if (!this.apiKey) {
      throw new Error('HuggingFace API key not configured');
    }

    const prompt = `You are a sentiment analysis system.

Task: Analyze the sentiment of multiple texts and return a JSON response with results for each text.

Sentiment categories: positive, negative, neutral

Return ONLY valid JSON in exactly this format:
{"results":[{"text":"","sentiment":"","confidence":0.00}]}

IMPORTANT: Return ONLY the JSON object. No markdown, no extra text.

TEXTS TO ANALYZE:
${texts.map((text, index) => `${index + 1}. ${text}`).join('\n')}

JSON:`;

    try {
      const response = await axios.post(
        this.endpoint,
        {
          model: this.model,
          messages: [
            {
              role: 'user',
              content: prompt,
            },
          ],
          temperature: 0.1,
          max_tokens: 2000,
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.data?.choices?.[0]?.message) {
        throw new Error('Invalid response structure from HuggingFace');
      }

      let text = response.data.choices[0].message.content || response.data.choices[0].message.reasoning_content || '';
      text = text.trim();

      // Remove markdown code blocks if present
      if (text.startsWith('```')) {
        const lines = text.split('\n');
        lines.shift(); // Remove first line (```)
        lines.pop();    // Remove last line (```)
        text = lines.join('\n');
      }

      // Parse JSON response
      let decoded;
      try {
        decoded = JSON.parse(text);
      } catch (error) {
        // Try to extract JSON from response if it contains extra text
        const start = text.indexOf('{');
        const end = text.lastIndexOf('}');
        if (start !== -1 && end !== -1 && end > start) {
          const maybeJson = text.substring(start, end + 1);
          try {
            decoded = JSON.parse(maybeJson);
          } catch (jsonError) {
            console.error('Failed to parse extracted JSON:', maybeJson);
            throw new Error('Could not parse JSON response');
          }
        } else {
          console.error('No JSON found in response:', text);
          throw new Error('Could not parse JSON response');
        }
      }

      return decoded;
    } catch (error) {
      console.error('HuggingFace Bulk API Error:', error);
      throw new Error(`Bulk sentiment analysis failed: ${error.message}`);
    }
  }
}

export default new HuggingFaceService();
