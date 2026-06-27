const { obterNoticiasIRacing, obterStatusIRacing } = require('./iracing');

async function criarCanal(guild, nome, descricao) {
    try {
        const channel = await guild.channels.create({
            name: nome.toLowerCase().replace(/\s+/g, '-'),
            type: 0,
            topic: descricao || 'Canal criado pelo Jarvis',
        });
        return { sucesso: true, canal: channel, mensagem: `✅ Canal <#${channel.id}> criado com sucesso!` };
    } catch (error) {
        console.error('Erro ao criar canal:', error);
        return { sucesso: false, mensagem: `❌ Erro ao criar canal: ${error.message}` };
    }
}

async function criarCargo(guild, nome) {
    try {
        const role = await guild.roles.create({
            name: nome,
            color: Math.floor(Math.random() * 16777215),
        });
        return { sucesso: true, cargo: role, mensagem: `✅ Cargo @${role.name} criado com sucesso!` };
    } catch (error) {
        console.error('Erro ao criar cargo:', error);
        return { sucesso: false, mensagem: `❌ Erro ao criar cargo: ${error.message}` };
    }
}

async function deletarCanal(guild, nome) {
    try {
        const channel = guild.channels.cache.find((ch) => ch.name === nome.toLowerCase().replace(/\s+/g, '-'));
        if (!channel) {
            return { sucesso: false, mensagem: `❌ Canal "${nome}" não encontrado.` };
        }
        await channel.delete();
        return { sucesso: true, mensagem: `✅ Canal "${nome}" deletado com sucesso!` };
    } catch (error) {
        console.error('Erro ao deletar canal:', error);
        return { sucesso: false, mensagem: `❌ Erro ao deletar canal: ${error.message}` };
    }
}

async function darCargo(guild, usuarioRef, cargoNome) {
    try {
        const member = guild.members.cache.find((m) => m.user.id === usuarioRef || m.displayName === usuarioRef);
        if (!member) {
            return { sucesso: false, mensagem: `❌ Usuário "${usuarioRef}" não encontrado.` };
        }
        const role = guild.roles.cache.find((r) => r.name === cargoNome);
        if (!role) {
            return { sucesso: false, mensagem: `❌ Cargo "${cargoNome}" não encontrado.` };
        }
        await member.roles.add(role);
        return { sucesso: true, mensagem: `✅ Cargo @${cargoNome} dado a ${member.displayName}!` };
    } catch (error) {
        console.error('Erro ao dar cargo:', error);
        return { sucesso: false, mensagem: `❌ Erro ao dar cargo: ${error.message}` };
    }
}

async function executarAcao(intencao, guild, interaction) {
    switch (intencao.acao) {
        case 'criar_canal':
            return await criarCanal(guild, intencao.nome, intencao.descricao);
        case 'deletar_canal':
            return await deletarCanal(guild, intencao.nome);
        case 'criar_cargo':
            return await criarCargo(guild, intencao.nome);
        case 'dar_cargo':
            return await darCargo(guild, intencao.usuario, intencao.cargo);
        case 'iracing_noticias':
            return await obterNoticiasIRacing(guild);
        case 'iracing_status':
            return await obterStatusIRacing(guild);
        case 'conversa':
            return { sucesso: true, mensagem: intencao.resposta };
        default:
            return { sucesso: true, mensagem: 'Ação não reconhecida.' };
    }
}

module.exports = {
    criarCanal,
    criarCargo,
    deletarCanal,
    darCargo,
    executarAcao,
};
