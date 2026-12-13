import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ViewBoundaryProps {
  onError?: () => void;
  fallback: ReactNode;
  children: ReactNode;
}

interface ViewBoundaryState {
  hasError: boolean;
}

export class ViewBoundary extends Component<ViewBoundaryProps, ViewBoundaryState> {
  state: ViewBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ViewBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    this.props.onError?.();
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}
