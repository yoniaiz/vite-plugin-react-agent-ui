const config = {
  asyncWrapper: <T>(run: () => T) => run(),
  eventWrapper: <T>(run: () => T) => run(),
  getElementError: (message: string) => new Error(message),
}

export function getConfig() {
  return config
}
