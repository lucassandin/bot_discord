const { EmbedBuilder } = require('discord.js');
const { getConfig, setConfig } = require('./config');

const IRACING_FEED_URL = 'https://www.iracing.com/feed/';

function decodeHtmlEntities(value) {
    return String(value || '')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&#039;|&#39;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/&nbsp;/g, ' ')
        .replace(/&#124;/g, '|')
        .replace(/&#038;/g, '&')
        .replace(/&#187;/g, '»')
        .replace(/&#8211;/g, '–')
        .replace(/&#8217;/g, '’')
        .replace(/&#8216;/g, '‘')
        .replace(/&#8230;/g, '…')
        .replace(/&#8220;/g, '“')
        .replace(/&#8221;/g, '”')
        .replace(/<br\s*\/?>/gi, '\n');
}

function stripHtml(value) {
    return decodeHtmlEntities(value)
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function parseRssItems(xml) {
    const items = [];
    const itemMatches = [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)];

    for (const match of itemMatches) {
        const itemXml = match[1];
        const title = stripHtml((itemXml.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '');
        const link = (itemXml.match(/<link>([\s\S]*?)<\/link>/i) || [])[1] || '';
        const description = stripHtml((itemXml.match(/<description>([\s\S]*?)<\/description>/i) || [])[1] || '');
        const pubDate = (itemXml.match(/<pubDate>([\s\S]*?)<\/pubDate>/i) || [])[1] || '';

        if (title && link) {
            items.push({ title, link, description, pubDate });
        }
    }

    return items;
}

async function publicarNoticiaIracing(guild, noticia) {
    const config = getConfig(guild);
    if (!config.canalNoticiasId) {
        return {
            sucesso: false,
            mensagem: '⚠️ Nenhum canal de notícias do iRacing foi configurado. Use /configurar-iracing para definir um canal.',
        };
    }

    const canal = guild.channels.cache.get(config.canalNoticiasId);
    if (!canal || canal.type !== 0) {
        return {
            sucesso: false,
            mensagem: '⚠️ O canal configurado não foi encontrado ou não é um canal de texto.',
        };
    }

    const description = noticia.description
        ? `${noticia.description.slice(0, 200)}${noticia.description.length > 200 ? '...' : ''}`
        : 'Clique para ler a notícia completa.';

    const embed = new EmbedBuilder()
        .setTitle(noticia.title)
        .setURL(noticia.link)
        .setDescription(description)
        .setTimestamp(noticia.pubDate ? new Date(noticia.pubDate) : new Date())
        .setFooter({ text: 'iRacing News' });

    await canal.send({ embeds: [embed] });
    return {
        sucesso: true,
        mensagem: `✅ Notícia publicada em ${canal}`,
    };
}

async function obterNoticiasIRacing(guild) {
    try {
        const response = await fetch(IRACING_FEED_URL);
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const xml = await response.text();
        const items = parseRssItems(xml);

        if (!items.length) {
            return {
                sucesso: false,
                mensagem: '❌ Não foi possível ler as notícias do iRacing no momento.',
            };
        }

        const latest = items[0];
        const config = getConfig(guild);

        if (config.lastNewsLink === latest.link) {
            return {
                sucesso: true,
                mensagem: `📰 Não há novidades novas no momento. Última notícia: **${latest.title}**`,
            };
        }

        if (guild && config.canalNoticiasId) {
            await publicarNoticiaIracing(guild, latest);
        }

        setConfig(guild, { lastNewsLink: latest.link });

        return {
            sucesso: true,
            mensagem: `📰 Última notícia do iRacing: **${latest.title}**\n${latest.link}`,
        };
    } catch (error) {
        console.error('Erro ao obter notícias do iRacing:', error);
        return {
            sucesso: false,
            mensagem: '❌ Erro ao conectar com o feed do iRacing.',
        };
    }
}

async function verificarEPublicarNoticiasIracing(guild) {
    if (!guild) return;

    const config = getConfig(guild);
    if (!config.canalNoticiasId) return;

    const resultado = await obterNoticiasIRacing(guild);
    if (!resultado.sucesso && resultado.mensagem.includes('Não há novidades')) {
        return;
    }
}

function obterStatusIRacing(guild) {
    const config = getConfig(guild);
    if (!config.canalNoticiasId) {
        return {
            sucesso: true,
            mensagem: '⚠️ O canal de notícias do iRacing ainda não foi configurado. Use /configurar-iracing #canal para definir um canal.',
        };
    }

    const canal = guild.channels.cache.get(config.canalNoticiasId);
    const canalNome = canal ? `#${canal.name}` : `ID ${config.canalNoticiasId}`;
    const ultimaNoticia = config.lastNewsLink
        ? `Última notícia publicada: ${config.lastNewsLink}`
        : 'Nenhuma notícia publicada ainda.';

    return {
        sucesso: true,
        mensagem: `✅ O canal ${canalNome} está configurado para publicar notícias do iRacing.\n🕒 O bot verifica o feed a cada 15 minutos.\n${ultimaNoticia}`,
    };
}

module.exports = {
    obterNoticiasIRacing,
    verificarEPublicarNoticiasIracing,
    obterStatusIRacing,
};
