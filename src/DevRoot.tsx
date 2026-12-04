import { useEffect } from 'react';
import App from './App';
import { mountPage } from './client';

export default function DevRoot() {
  useEffect(() => mountPage(document), []);
  return <App />;
}
