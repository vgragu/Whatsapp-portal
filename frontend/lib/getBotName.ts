export const getBotName = (
  botFlowId: string,
  botsFlows: { id: string; name: string }[]
) => {
  const bot = botsFlows.find((b) => b.id === botFlowId);
  return bot ? bot.name : "—";
};
