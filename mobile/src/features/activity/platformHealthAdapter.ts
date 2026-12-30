import { Linking, Platform } from 'react-native'
import { createUnavailableHealthAdapter, type HealthAdapter } from './healthAdapter'
import { createHealthConnectAdapter, type HealthConnectClient } from './healthConnectAdapter'
import { createHealthKitAdapter, type HealthKitClient } from './healthKitAdapter'

/**
 * Picks the health adapter for this phone. Each native package is loaded
 * only on its own platform, so iOS never loads Health Connect and Android
 * never loads HealthKit. Both need a development build: Expo Go can't
 * load native health modules.
 */
export async function createPlatformHealthAdapter(): Promise<HealthAdapter> {
  if (Platform.OS === 'ios') {
    const healthkit = await import('@kingstinct/react-native-healthkit')
    const client: HealthKitClient = {
      isHealthDataAvailableAsync: () => healthkit.isHealthDataAvailableAsync(),
      getRequestStatusForAuthorization: (toCheck) => healthkit.getRequestStatusForAuthorization(toCheck),
      requestAuthorization: (toRequest) => healthkit.requestAuthorization(toRequest),
      queryStatisticsForQuantity: (identifier, statistics, options) =>
        healthkit.queryStatisticsForQuantity(identifier, statistics, options),
      // Apple doesn't let apps open their Health permissions directly; the Health app is the closest place.
      openHealthSettings: async () => {
        if (await Linking.canOpenURL('x-apple-health://')) await Linking.openURL('x-apple-health://')
        else await Linking.openSettings()
      },
    }
    return createHealthKitAdapter(client)
  }

  if (Platform.OS === 'android') {
    const healthConnect = await import('react-native-health-connect')
    const client: HealthConnectClient = {
      getSdkStatus: () => healthConnect.getSdkStatus(),
      initialize: () => healthConnect.initialize(),
      getGrantedPermissions: () => healthConnect.getGrantedPermissions(),
      requestPermission: (permissions) => healthConnect.requestPermission(permissions),
      aggregateRecord: (request) => healthConnect.aggregateRecord(request),
      openHealthConnectSettings: () => healthConnect.openHealthConnectSettings(),
    }
    return createHealthConnectAdapter(client)
  }

  return createUnavailableHealthAdapter()
}
