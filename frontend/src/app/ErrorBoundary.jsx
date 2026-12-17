import { Component } from 'react';
export default class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return <main className="container section"><div className="panel narrow"><h1>Something went wrong</h1><p>Your saved activity is still available. Reload the page to try again.</p><button className="button" onClick={() => window.location.reload()}>Reload page</button></div></main>;
    return this.props.children;
  }
}
