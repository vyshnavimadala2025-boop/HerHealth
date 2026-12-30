import { Component, type ReactNode } from 'react'

interface Props {
  fallback: ReactNode
  children: ReactNode
  onError?: () => void
}

/**
 * Error boundary for an optional 3D layer. Unlike the app-level
 * ErrorBoundary (a full-screen recovery page), a failed decorative scene
 * should simply disappear and leave the 2D twin in place — silently, with
 * no health data involved, so nothing is logged.
 */
class SceneErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch() {
    this.props.onError?.()
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

export default SceneErrorBoundary
