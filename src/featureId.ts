export function featureId(properties: Record<string, unknown>) {
  return String(properties.fid ?? properties.FID ?? properties.OBJECTID ?? properties.id ?? 'demo')
}
