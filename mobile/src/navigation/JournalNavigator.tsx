import { createNativeStackNavigator } from '@react-navigation/native-stack'
import JournalScreen from '../features/journal/JournalScreen'
import JournalEntryScreen from '../features/journal/JournalEntryScreen'
import { colors } from '../theme/colors'
import type { JournalStackParamList } from '../types/navigation'

const Stack = createNativeStackNavigator<JournalStackParamList>()

/** Journal's own nested stack, mounted as the "Journal" tab in AuthenticatedNavigator. */
function JournalNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.foreground,
      }}
    >
      <Stack.Screen name="JournalList" component={JournalScreen} options={{ headerShown: false }} />
      <Stack.Screen
        name="JournalEntry"
        component={JournalEntryScreen}
        options={({ route }) => ({ title: route.params.entryId ? 'Edit Entry' : 'New Entry' })}
      />
    </Stack.Navigator>
  )
}

export default JournalNavigator
