import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createBin,
  getWebhookUrl,
  listBins,
  listEvents,
  replayEvent,
  sendSampleWebhook
} from './api/webhookApi.js';

function formatBody(body) {
  if (typeof body === 'string') {
    try {
      return JSON.stringify(JSON.parse(body), null, 2);
    } catch {
      return body;
    }
  }
  return body == null ? 'No request body' : JSON.stringify(body, null, 2);
}

function formatDate(value) {
  if (!value) return 'Unknown time';
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'medium'
  }).format(new Date(value));
}

function ErrorMessage({ children }) {
  if (!children) return null;
  return <p className="error-message" role="alert">{children}</p>;
}

function App() {
  const [bins, setBins] = useState([]);
  const [selectedBinId, setSelectedBinId] = useState('');
  const [events, setEvents] = useState([]);
  const [activeEventId, setActiveEventId] = useState('');
  const [binName, setBinName] = useState('');
  const [search, setSearch] = useState('');
  const [method, setMethod] = useState('');
  const [targetUrl, setTargetUrl] = useState('');
  const [replayResult, setReplayResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const [binsLoading, setBinsLoading] = useState(true);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [creatingBin, setCreatingBin] = useState(false);
  const [sendingSample, setSendingSample] = useState(false);
  const [replaying, setReplaying] = useState(false);
  const [binsError, setBinsError] = useState('');
  const [eventsError, setEventsError] = useState('');
  const [actionError, setActionError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const pendingEventRef = useRef('');

  const selectedBin = bins.find((bin) => bin._id === selectedBinId);
  const selectedEvent = events.find((event) => event._id === activeEventId) || events[0];
  const webhookUrl = useMemo(
    () => selectedBin ? getWebhookUrl(selectedBin.slug) : '',
    [selectedBin]
  );

  useEffect(() => {
    let active = true;
    listBins()
      .then((loadedBins) => {
        if (!active) return;
        setBins(loadedBins);
        setSelectedBinId((current) => current || loadedBins[0]?._id || '');
      })
      .catch((error) => {
        if (active) setBinsError(error.message);
      })
      .finally(() => {
        if (active) setBinsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedBin) {
      setEvents([]);
      setActiveEventId('');
      setEventsLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      setEventsLoading(true);
      setEventsError('');
      listEvents(selectedBin.slug, { search, method, signal: controller.signal })
        .then((loadedEvents) => {
          setEvents(loadedEvents);
          setActiveEventId((current) => {
            const desiredId = pendingEventRef.current || current;
            pendingEventRef.current = '';
            const nextId = loadedEvents.some((event) => event._id === desiredId)
              ? desiredId
              : loadedEvents[0]?._id || '';
            return nextId;
          });
        })
        .catch((error) => {
          if (error.name !== 'AbortError') setEventsError(error.message);
        })
        .finally(() => {
          if (!controller.signal.aborted) setEventsLoading(false);
        });
    }, search ? 250 : 0);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [selectedBin, search, method, refreshKey]);

  const selectBin = useCallback((binId) => {
    setSelectedBinId(binId);
    setActiveEventId('');
    setEvents([]);
    setReplayResult(null);
    setActionError('');
    setCopied(false);
  }, []);

  async function handleCreateBin(event) {
    event.preventDefault();
    const name = binName.trim();
    if (!name) return;

    setCreatingBin(true);
    setBinsError('');
    setActionError('');
    try {
      const bin = await createBin(name);
      setBins((current) => [...current, bin]);
      setBinName('');
      selectBin(bin._id);
    } catch (error) {
      setActionError(error.message);
    } finally {
      setCreatingBin(false);
    }
  }

  async function handleCopyUrl() {
    try {
      await navigator.clipboard.writeText(webhookUrl);
      setCopied(true);
      setActionError('');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setActionError('Clipboard access is unavailable in this browser.');
    }
  }

  async function handleSample() {
    if (!selectedBin) return;
    setSendingSample(true);
    setActionError('');
    try {
      const result = await sendSampleWebhook(selectedBin.slug);
      pendingEventRef.current = result.eventId || '';
      setRefreshKey((current) => current + 1);
    } catch (error) {
      setActionError(error.message);
    } finally {
      setSendingSample(false);
    }
  }

  async function handleReplay(event) {
    event.preventDefault();
    if (!selectedEvent) return;

    setReplaying(true);
    setReplayResult(null);
    setActionError('');
    try {
      const result = await replayEvent(selectedEvent._id, targetUrl.trim());
      setReplayResult(result);
      setRefreshKey((current) => current + 1);
    } catch (error) {
      setActionError(error.message);
    } finally {
      setReplaying(false);
    }
  }

  function chooseEvent(id) {
    setActiveEventId(id);
    setReplayResult(null);
    setActionError('');
  }

  const bodyDisplay = selectedEvent ? formatBody(selectedEvent.body) : '';

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" aria-label="Webhook Inspector home">
          <span className="brand-mark">W</span>
          <span>hook<span className="brand-light">desk</span></span>
        </a>

        <div className="workspace-label">WORKSPACE</div>
        <div className="workspace-card">
          <span className="workspace-avatar">F</span>
          <span className="workspace-name">Personal workspace</span>
          <span className="workspace-chevron" aria-hidden="true">⌄</span>
        </div>

        <div className="sidebar-section-heading">
          <span>YOUR BINS</span>
          <span className="count-pill">{bins.length}</span>
        </div>
        {binsLoading ? (
          <div className="sidebar-state">Loading bins<span className="loading-dots">...</span></div>
        ) : binsError ? (
          <div className="sidebar-state sidebar-error" role="alert">{binsError}</div>
        ) : bins.length ? (
          <nav className="bin-list" aria-label="Webhook bins">
            {bins.map((bin) => (
              <button
                className={`bin-item${selectedBinId === bin._id ? ' active' : ''}`}
                key={bin._id}
                onClick={() => selectBin(bin._id)}
                type="button"
              >
                <span className="bin-icon" aria-hidden="true">▦</span>
                <span className="bin-item-name">{bin.name}</span>
                {selectedBinId === bin._id && <span className="active-indicator" />}
              </button>
            ))}
          </nav>
        ) : (
          <div className="sidebar-state">No bins yet. Create one to get started.</div>
        )}

        <form className="new-bin-form" onSubmit={handleCreateBin}>
          <label htmlFor="bin-name">Create a bin</label>
          <div className="new-bin-input">
            <input
              id="bin-name"
              maxLength={120}
              onChange={(event) => setBinName(event.target.value)}
              placeholder="e.g. Local development"
              value={binName}
            />
            <button aria-label="Create bin" disabled={creatingBin || !binName.trim()} type="submit">
              {creatingBin ? '…' : '+'}
            </button>
          </div>
        </form>

        <div className="sidebar-footer">
          <span className="footer-status-dot" />
          <span>Webhook inbox</span>
          <span className="footer-version">LOCAL</span>
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Workspace</span>
            <span className="breadcrumb-divider">/</span>
            <strong>{selectedBin?.name || 'Overview'}</strong>
          </div>
          <div className="topbar-right">
            <span className="api-indicator"><span /> API workspace</span>
            <span className="user-avatar">M</span>
          </div>
        </header>

        <div className="page-content">
          {selectedBin ? (
            <>
              <section className="page-heading">
                <div>
                  <div className="eyebrow">WEBHOOK INBOX <span>/</span> {selectedBin.slug}</div>
                  <h1>Request inbox</h1>
                  <p className="page-subtitle">Inspect incoming requests, then replay them wherever you need.</p>
                </div>
                <button className="button button-primary sample-button" disabled={sendingSample} onClick={handleSample} type="button">
                  {sendingSample ? <span className="button-spinner" /> : <span aria-hidden="true">↗</span>}
                  {sendingSample ? 'Sending sample...' : 'Send sample webhook'}
                </button>
              </section>

              <section className="hook-card">
                <div className="hook-card-copy">
                  <div className="hook-card-label"><span className="hook-pulse" /> YOUR WEBHOOK URL</div>
                  <code>{webhookUrl}</code>
                  <p>Send any HTTP request here to capture it in this inbox.</p>
                </div>
                <button className={`button button-copy${copied ? ' copied' : ''}`} onClick={handleCopyUrl} type="button">
                  <span aria-hidden="true">{copied ? '✓' : '▢'}</span>
                  {copied ? 'Copied' : 'Copy URL'}
                </button>
              </section>

              <ErrorMessage>{actionError}</ErrorMessage>

              <section className="inbox-toolbar">
                <div className="inbox-heading">
                  <h2>Captured requests</h2>
                  <span className="count-pill count-pill-light">{events.length}</span>
                </div>
                <div className="filters">
                  <label className="search-field">
                    <span aria-hidden="true">⌕</span>
                    <input
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Search requests..."
                      type="search"
                      value={search}
                    />
                    {search && <button aria-label="Clear search" onClick={() => setSearch('')} type="button">×</button>}
                  </label>
                  <select aria-label="Filter by method" onChange={(event) => setMethod(event.target.value)} value={method}>
                    <option value="">All methods</option>
                    <option>GET</option>
                    <option>POST</option>
                    <option>PUT</option>
                    <option>PATCH</option>
                    <option>DELETE</option>
                  </select>
                </div>
              </section>

              <section className="request-workspace">
                <div className="request-list-panel">
                  {eventsLoading ? (
                    <div className="panel-state"><span className="large-spinner" />Loading requests...</div>
                  ) : eventsError ? (
                    <div className="panel-state panel-state-error">
                      <span className="state-icon">!</span>
                      <strong>Couldn’t load requests</strong>
                      <p>{eventsError}</p>
                      <button className="text-button" onClick={() => setRefreshKey((key) => key + 1)} type="button">Try again</button>
                    </div>
                  ) : events.length === 0 ? (
                    <div className="panel-state empty-state">
                      <span className="empty-illustration" aria-hidden="true">↘</span>
                      <strong>{search || method ? 'No matching requests' : 'Your inbox is empty'}</strong>
                      <p>{search || method ? 'Try another search or clear the filters.' : 'Send a sample webhook to see your first request.'}</p>
                      {!search && !method && (
                        <button className="button button-secondary" disabled={sendingSample} onClick={handleSample} type="button">
                          Send a sample
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="request-list" aria-label="Captured requests">
                      {events.map((request) => (
                        <button
                          aria-pressed={selectedEvent?._id === request._id}
                          className={`request-row${selectedEvent?._id === request._id ? ' selected' : ''}`}
                          key={request._id}
                          onClick={() => chooseEvent(request._id)}
                          type="button"
                        >
                          <span className={`method-badge method-${request.method?.toLowerCase() || 'other'}`}>{request.method || 'HTTP'}</span>
                          <span className="request-row-content">
                            <strong>{request.headers?.['content-type'] || 'Webhook request'}</strong>
                            <span>{formatDate(request.receivedAt)}</span>
                          </span>
                          <span className="request-row-arrow" aria-hidden="true">›</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="detail-panel">
                  {selectedEvent ? (
                    <>
                      <div className="detail-header">
                        <div>
                          <div className="detail-kicker">REQUEST DETAILS</div>
                          <h2><span className={`method-badge method-${selectedEvent.method?.toLowerCase() || 'other'}`}>{selectedEvent.method}</span>Captured request</h2>
                          <p>{formatDate(selectedEvent.receivedAt)}</p>
                        </div>
                        <span className="detail-id" title={selectedEvent._id}>#{selectedEvent._id?.slice(-6)}</span>
                      </div>

                      <div className="detail-scroll">
                        <section className="detail-section">
                          <div className="detail-section-heading">
                            <h3>Headers</h3>
                            <span>{Object.keys(selectedEvent.headers || {}).length} fields</span>
                          </div>
                          <pre className="code-block headers-block">{JSON.stringify(selectedEvent.headers || {}, null, 2)}</pre>
                        </section>

                        <section className="detail-section">
                          <div className="detail-section-heading">
                            <h3>Request body</h3>
                            <span>JSON</span>
                          </div>
                          <pre className="code-block body-block">{bodyDisplay}</pre>
                        </section>

                        <section className="replay-section">
                          <div className="detail-section-heading">
                            <div>
                              <h3>Replay request</h3>
                              <p>Forward this payload to a public HTTP(S) endpoint.</p>
                            </div>
                          </div>
                          <form className="replay-form" onSubmit={handleReplay}>
                            <label htmlFor="target-url">Target URL</label>
                            <input
                              id="target-url"
                              onChange={(event) => setTargetUrl(event.target.value)}
                              placeholder="https://api.example.com/webhooks"
                              required
                              type="url"
                              value={targetUrl}
                            />
                            <button className="button button-primary replay-button" disabled={replaying} type="submit">
                              {replaying ? <span className="button-spinner" /> : <span aria-hidden="true">↗</span>}
                              {replaying ? 'Replaying...' : 'Replay webhook'}
                            </button>
                          </form>
                          {replayResult && (
                            <div className={`replay-result${replayResult.success ? ' success' : ' failure'}`} role="status">
                              <span className="result-mark">{replayResult.success ? '✓' : '!'}</span>
                              <span className="result-copy">
                                <strong>{replayResult.success ? 'Replay complete' : 'Replay failed'}</strong>
                                {replayResult.error && <small>{replayResult.error}</small>}
                              </span>
                              <span className="result-metrics">
                                <strong>{replayResult.statusCode || (replayResult.failureStatus === 400 ? 'BLOCKED' : 'ERR')}</strong>
                                <small>{replayResult.durationMs ?? 0} ms</small>
                              </span>
                            </div>
                          )}
                        </section>
                      </div>
                    </>
                  ) : (
                    <div className="panel-state detail-empty">
                      <span className="detail-empty-icon" aria-hidden="true">⌁</span>
                      <strong>Select a request</strong>
                      <p>Choose a captured request to inspect its headers and payload.</p>
                    </div>
                  )}
                </div>
              </section>
            </>
          ) : binsLoading ? (
            <div className="full-page-state"><span className="large-spinner" />Loading your workspace...</div>
          ) : binsError ? (
            <div className="full-page-state">
              <span className="state-icon">!</span>
              <strong>Couldn’t connect to your workspace</strong>
              <p>{binsError}</p>
              <button className="button button-secondary" onClick={() => {
                setBinsLoading(true);
                setBinsError('');
                listBins().then((loaded) => {
                  setBins(loaded);
                  setSelectedBinId(loaded[0]?._id || '');
                }).catch((error) => setBinsError(error.message)).finally(() => setBinsLoading(false));
              }} type="button">Try again</button>
            </div>
          ) : (
            <div className="welcome-panel">
              <div className="welcome-orbit"><span>↘</span></div>
              <div className="eyebrow">WELCOME TO HOOKDESK</div>
              <h1>Catch every request.</h1>
              <p>Create a bin to get a unique webhook URL. Send a sample request and inspect the full payload right here.</p>
              <label className="welcome-create-label" htmlFor="bin-name">Start with a bin name</label>
              <div className="welcome-create-hint">Use the form in the sidebar to create your first bin.</div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default App;
