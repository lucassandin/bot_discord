const OpenAI = require('openai');

const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
});

const CLAUDE_API_KEY = process.env.CLAUDE_API_KEY;
const CLAUDE_MODEL = process.env.CLAUDE_MODEL || 'claude-3.5';
const CLAUDE_URL = process.env.CLAUDE_API_URL || 'https://api.anthropic.com/v1/complete';
const LOCAL_AGENT_URL = process.env.LOCAL_AGENT_URL;

function hasOpenAI() {
    return Boolean(process.env.OPENAI_API_KEY);
}

function hasClaude() {
    return Boolean(CLAUDE_API_KEY);
}

function hasLocalAgent() {
    return Boolean(LOCAL_AGENT_URL);
}

async function callOpenAI(prompt, systemMessage, temperature = 0.7) {
    if (!hasOpenAI()) {
        throw new Error('OpenAI API key is not configured.');
    }

    const response = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
            {
                role: 'system',
                content: systemMessage,
            },
            {
                role: 'user',
                content: prompt,
            },
        ],
        temperature,
    });

    return response.choices?.[0]?.message?.content?.trim();
}

async function callClaude(prompt, systemMessage, temperature = 0.7) {
    if (!hasClaude()) {
        throw new Error('Claude API key is not configured.');
    }

    const anthropicPrompt = `${systemMessage}\n\nHuman: ${prompt}\n\nAssistant:`;
    const response = await fetch(CLAUDE_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${CLAUDE_API_KEY}`,
        },
        body: JSON.stringify({
            model: CLAUDE_MODEL,
            prompt: anthropicPrompt,
            max_tokens_to_sample: 1000,
            temperature,
        }),
    });

    if (!response.ok) {
        const body = await response.text();
        throw new Error(`Claude request failed: ${response.status} ${body}`);
    }

    const json = await response.json();
    return json.completion?.trim() || json.output?.trim() || '';
}

async function callLocalAgent(prompt, systemMessage) {
    if (!hasLocalAgent()) {
        throw new Error('Local agent URL is not configured.');
    }

    const model = process.env.LOCAL_AGENT_MODEL || 'mistral';
    const response = await fetch(LOCAL_AGENT_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            model: model,
            prompt: `${systemMessage}\n\n${prompt}`,
            stream: false,
        }),
    });

    if (!response.ok) {
        const body = await response.text();
        throw new Error(`Local agent request failed: ${response.status} ${body}`);
    }

    const json = await response.json();
    return json.response?.trim() || '';
}

async function askWithFallback(prompt, systemMessage, temperature = 0.7) {
    const errors = [];

    if (hasOpenAI()) {
        try {
            return await callOpenAI(prompt, systemMessage, temperature);
        } catch (error) {
            errors.push(`OpenAI: ${error.message}`);
        }
    }

    if (hasClaude()) {
        try {
            return await callClaude(prompt, systemMessage, temperature);
        } catch (error) {
            errors.push(`Claude: ${error.message}`);
        }
    }

    if (hasLocalAgent()) {
        try {
            return await callLocalAgent(prompt, systemMessage);
        } catch (error) {
            errors.push(`LocalAgent: ${error.message}`);
        }
    }

    const errorMessage = `Nenhum agente disponível ou todos falharam. Detalhes: ${errors.join(' | ')}`;
    throw new Error(errorMessage);
}

async function askJarvis(prompt) {
    const systemMessage = 'Você é JarvisWave, um assistente útil e conciso em português.';
    return askWithFallback(prompt, systemMessage, 0.7);
}

async function interpretarIntencao(prompt) {
    const systemMessage = `Você é um interpretador de intenções. Analise o pedido do usuário e responda APENAS com um JSON válido (sem markdown, sem explicação, apenas JSON puro).

Ações possíveis:
- criar_canal: {acao: "criar_canal", nome: "nome-do-canal", descricao: "descrição"}
- deletar_canal: {acao: "deletar_canal", nome: "nome-do-canal"}
- criar_cargo: {acao: "criar_cargo", nome: "nome-do-cargo"}
- dar_cargo: {acao: "dar_cargo", usuario: "@usuario ou id", cargo: "nome-do-cargo"}
- iracing_noticias: {acao: "iracing_noticias"}
- iracing_status: {acao: "iracing_status"}
- conversa: {acao: "conversa", resposta: "sua resposta aqui"}

Use iracing_noticias apenas quando o usuário pedir explicitamente a última notícia do iRacing. Use iracing_status quando o usuário perguntar se o canal está configurado ou qual a frequência de atualização.
Se não entender como uma ação específica, retorne uma conversa normal.`;

    const content = await askWithFallback(prompt, systemMessage, 0.5);

    try {
        return JSON.parse(content);
    } catch (error) {
        console.error('Erro ao parsear JSON:', content);
        return { acao: 'conversa', resposta: content };
    }
}

module.exports = {
    askJarvis,
    interpretarIntencao,
};
