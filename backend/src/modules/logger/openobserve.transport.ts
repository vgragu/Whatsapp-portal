import Transport from 'winston-transport';
import axios from 'axios';

export class OpenObserveTransport extends Transport {
  private apiKey: string;
  private serviceName: string;
  private environment: string;
  private site: string;

  constructor(opts: any) {
    super(opts);
    this.apiKey = opts.apiKey;
    this.serviceName = opts.serviceName;
    this.environment = opts.environment || 'development';
    this.site = opts.site || 'https://api.openobserve.ai';
  }

  log(info: any, callback: () => void) {
    setImmediate(() => this.emit('logged', info));

    // Send log to OpenObserve
    axios
      .post(
        `${this.site}/logs`,
        {
          message: info.message,
          level: info.level,
          service: this.serviceName,
          env: this.environment,
          meta: info.meta || {},
          timestamp: new Date().toISOString(),
        },
        {
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
        },
      )
      .catch((err) => {
        console.error('Failed to send log to OpenObserve:', err.message);
      });

    callback();
  }
}
