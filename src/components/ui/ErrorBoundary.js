import { Component } from 'react'

// Contains a render error to the part of the screen that caused it. For optional extras (the roaming pet): if one
// breaks, it is logged and hidden, and the rest of the app keeps working instead of going blank.
export class ErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error, info) {
    console.error(`PokeFocus: ${this.props.name ?? 'a component'} failed and was hidden`, error, info?.componentStack)
  }

  render() {
    return this.state.failed ? (this.props.fallback ?? null) : this.props.children
  }
}
