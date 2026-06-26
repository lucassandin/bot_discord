const OpenAI = require('openai');

const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
});

async function askOpenAI(prompt) {
    const response = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
            {
                role: 'system',
                content: 'Você é JarvisWave, um assistente útil e conciso em português.',
            },
            {
                role: 'user',
                content: prompt,
            },
        ],
        temperature: 0.7,
    });

    return response.choices?.[0]?.message?.content?.trim();
}

async function interpretarIntencao(prompt) {
    const response = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
            {
                role: 'system',
                content: `Você é um interpretador de intenções. Analise o pedido do usuário e responda APENAS com um JSON válido (sem markdown, sem explicação, apenas JSON puro).

Ações possíveis:
- criar_canal: {acao: "criar_canal", nome: "nome-do-canal", descricao: "descrição"}
- deletar_canal: {acao: "deletar_canal", nome: "nome-do-canal"}
- criar_cargo: {acao: "criar_cargo", nome: "nome-do-cargo"}
- dar_cargo: {acao: "dar_cargo", usuario: "@usuario ou id", cargo: "nome-do-cargo"}
- iracing_noticias: {acao: "iracing_noticias"}
- conversa: {acao: "conversa", resposta: "sua resposta aqui"}

Se não entender como uma ação específica, retorne uma conversa normal.
`,
            },
            {
                role: 'user',
                content: prompt,
            },
        ],
        temperature: 0.5,
    });

    const content = response.choices?.[0]?.message?.content?.trim();

    try {
        return JSON.parse(content);
    } catch (error) {
        console.error('Erro ao parsear JSON:', content);
        return { acao: 'conversa', resposta: content };
    }
}

module.exports = {
    askOpenAI,
    interpretarIntencao,
};
