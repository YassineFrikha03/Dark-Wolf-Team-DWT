import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

class SectionErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error(`Erreur capturée dans la section ${this.props.sectionName || 'Admin'}:`, error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="dash-card"
          style={{
            padding: '32px 24px',
            textAlign: 'center',
            background: 'rgba(230, 0, 0, 0.05)',
            border: '1px solid rgba(230, 0, 0, 0.4)',
            borderRadius: '12px'
          }}
        >
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '50%',
              background: 'rgba(230, 0, 0, 0.2)',
              border: '1px solid #e60000',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px'
            }}
          >
            <AlertCircle size={24} color="#ff4d4d" />
          </div>

          <h3
            style={{
              fontFamily: '"Orbitron", sans-serif',
              fontSize: '18px',
              color: '#ffffff',
              marginBottom: '8px'
            }}
          >
            SECTION INDISPONIBLE TEMPORAIREMENT
          </h3>

          <p
            style={{
              color: '#94a3b8',
              fontSize: '13px',
              maxWidth: '520px',
              margin: '0 auto 16px',
              lineHeight: 1.6
            }}
          >
            Un problème est survenu lors du chargement de la section {this.props.sectionName || 'demandée'}.
            Vous pouvez cliquer ci-dessous pour recharger ce module sans quitter le tableau de bord.
          </p>

          {this.state.error && (
            <div
              style={{
                maxWidth: '650px',
                margin: '0 auto 20px',
                padding: '10px 14px',
                background: '#090d16',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '8px',
                color: '#ff8080',
                fontSize: '11px',
                fontFamily: 'monospace',
                textAlign: 'left',
                overflowX: 'auto'
              }}
            >
              {this.state.error.message || String(this.state.error)}
            </div>
          )}

          <button
            type="button"
            className="btn-rejoindre"
            onClick={this.handleReset}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 22px',
              cursor: 'pointer'
            }}
          >
            <RefreshCw size={15} />
            <span>Recharger ce module</span>
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default SectionErrorBoundary;
