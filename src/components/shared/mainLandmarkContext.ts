import { createContext } from 'react'

/** True once an ancestor already renders the page's <main> landmark (AppShell, AdminShell). */
export const MainLandmarkContext = createContext(false)
