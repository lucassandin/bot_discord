require('dotenv').config();

const {
    Client,
    GatewayIntentBits,
    Events,
    SlashCommandBuilder,
    REST,
    Routes,
} = require('discord.js');
const { askJarvis, interpretarIntencao } = require('./openai');
const { executarAcao } = require('./actions');
const { verificarEPublicarNoticiasIracing } = require('./iracing');
const { setConfig } = require('./config');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
    ],
});

const commands = [
    new SlashCommandBuilder()
        .setName('jarvis')
        .setDescription('Converse com o JarvisWave')
        .addStringOption((option) =>
            option
                .setName('mensagem')
                .setDescription('O que você quer pedir ao Jarvis')
                .setRequired(true)
        ),
    new SlashCommandBuilder()
        .setName('help')
        .setDescription('Mostra como usar o JarvisWave'),
    new SlashCommandBuilder()
        .setName('configurar-iracing')
        .setDescription('Define o canal onde o bot publicará notícias do iRacing')
        .addChannelOption((option) =>
            option
                .setName('canal')
                .setDescription('Canal de texto para publicar as notícias')
                .setRequired(true)
        ),
];

async function registerSlashCommands() {
    const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);

    try {
        const guildId = process.env.DISCORD_GUILD_ID;
        const route = guildId
            ? Routes.applicationGuildCommands(client.user.id, guildId)
            : Routes.applicationCommands(client.user.id);

        await rest.put(route, { body: commands.map((command) => command.toJSON()) });

        console.log(
            guildId
                ? `✅ Comando slash registrado no servidor ${guildId}`
                : '✅ Comando slash registrado globalmente'
        );
    } catch (error) {
        console.error('Erro ao registrar comandos slash:', error);
    }
}

function verificarPermissao(interaction) {
    if (!interaction.member) {
        return { autorizado: false, mensagem: '❌ Não foi possível verificar suas permissões.' };
    }

    const ehAdmin = interaction.member.permissions.has('Administrator');
    const ehOwner = interaction.guild.ownerId === interaction.user.id;

    if (ehAdmin || ehOwner) {
        return { autorizado: true };
    }

    return {
        autorizado: false,
        mensagem: '❌ Você precisa de permissões de Administrador para executar essa ação.',
    };
}

client.once(Events.ClientReady, async () => {
    console.log(`🤖 Bot online como ${client.user.tag}`);
    await registerSlashCommands();

    const publicarNoticiasPeriodicamente = async () => {
        for (const guild of client.guilds.cache.values()) {
            await verificarEPublicarNoticiasIracing(guild);
        }
    };

    await publicarNoticiasPeriodicamente();
    setInterval(() => {
        publicarNoticiasPeriodicamente().catch((error) => {
            console.error('Erro no loop de notícias do iRacing:', error);
        });
    }, 15 * 60 * 1000);
});

client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isChatInputCommand()) return;

    if (interaction.commandName === 'help') {
        await interaction.reply({
            content: `📖 **Como usar o JarvisWave**

**Comandos de Gerenciamento** (requer Admin):
- \`/jarvis criar canal de corrida\`
- \`/jarvis deletar canal suporte\`
- \`/jarvis criar cargo moderador\`
- \`/jarvis dar cargo @usuario moderador\`

**iRacing**:
- /configurar-iracing #canal-noticias — define onde publicar as notícias
- /jarvis notícias do iracing — traz a última notícia do feed
- /jarvis o canal do iracing-channel está configurado? — verifica o canal e frequência de atualização

**Conversa Normal**:
- /jarvis explique o que é iRacing
- /jarvis me diga uma frase motivacional

💡 Use perguntas claras para status e notícias diferentes.`,
            ephemeral: true,
        });
        return;
    }

    if (interaction.commandName === 'configurar-iracing') {
        const canal = interaction.options.getChannel('canal', true);
        setConfig(interaction.guild, { canalNoticiasId: canal.id });
        await interaction.reply({
            content: `✅ Canal de notícias do iRacing configurado para ${canal}.`,
            ephemeral: true,
        });
        return;
    }

    if (interaction.commandName !== 'jarvis') return;

    const prompt = interaction.options.getString('mensagem', true);

    try {
        await interaction.deferReply();

        // Interpretar a intenção do usuário
        const intencao = await interpretarIntencao(prompt);

        const manageActions = ['criar_canal', 'deletar_canal', 'criar_cargo', 'dar_cargo'];
        if (manageActions.includes(intencao.acao)) {
            const autorizacao = verificarPermissao(interaction);
            if (!autorizacao.autorizado) {
                return interaction.editReply(autorizacao.mensagem);
            }
        }

        // Executar a ação apropriada
        const resultado = await executarAcao(intencao, interaction.guild, interaction);

        await interaction.editReply(resultado.mensagem);
    } catch (error) {
        console.error('Erro ao responder pelo slash command:', error);
        await interaction.editReply('Desculpe, tive um problema ao processar sua mensagem.');
    }
});

client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot) return;

    const botMentioned = message.mentions.has(client.user);
    const isCommand = message.content.toLowerCase().startsWith('jarvis');

    if (!botMentioned && !isCommand) return;

    const prompt = message.content
        .replace(new RegExp(`<@!?${client.user.id}>`, 'g'), '')
        .replace(/^jarvis\s*/i, '')
        .trim();

    if (!prompt) {
        await message.reply('Olá! Como posso ajudar?');
        return;
    }

    try {
        await message.channel.sendTyping();
        const answer = await askJarvis(prompt);

        if (!answer) {
            await message.reply('Não consegui gerar uma resposta agora.');
            return;
        }

        await message.reply(answer);
    } catch (error) {
        console.error('Erro ao chamar o agente de IA:', error);
        await message.reply('Desculpe, tive um problema ao processar sua mensagem.');
    }
});

client.login(process.env.DISCORD_TOKEN);
