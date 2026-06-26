const configPorServidor = new Map();

function getConfigKey(guild) {
    return guild?.id || 'global';
}

function getConfig(guild) {
    return configPorServidor.get(getConfigKey(guild)) || { canalNoticiasId: null };
}

function setConfig(guild, patch) {
    const key = getConfigKey(guild);
    const atual = getConfig(guild);
    const nova = { ...atual, ...patch };
    configPorServidor.set(key, nova);
    return nova;
}

module.exports = {
    getConfig,
    setConfig,
};
