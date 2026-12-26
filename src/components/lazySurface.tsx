import { Component, createElement, lazy, type ComponentType, type ReactNode } from 'react'

type BoundaryProps = { children: ReactNode; retry: () => void }
class SurfaceBoundary extends Component<BoundaryProps, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <span role="alert" className="relative z-50 bg-background p-2 text-xs">
        could not open this tool. check your connection.{' '}
        <button type="button" data-surface-retry className="underline" onClick={() => {
          this.props.retry()
          this.setState({ failed: false })
        }}>try again</button>
      </span>
    )
  }
}

// React.lazy caches failures. Replace the rejected component on explicit retry.
export function lazySurface<P extends object>(load: () => Promise<{ default: ComponentType<P> }>) {
  let Surface = lazy(load)
  function Content(props: P) {
    return createElement(Surface as ComponentType<P>, props)
  }
  return function DeferredSurface(props: P) {
    return (
      <SurfaceBoundary retry={() => { Surface = lazy(load) }}>
        <Content {...props} />
      </SurfaceBoundary>
    )
  }
}
