"""
TenetBid AI SDK — Python Client

Drop this file into your project to integrate TenetBid AI
tender analysis and document preparation into any Python app.

Installation:
    pip install requests

Usage:
    from tenetbid_sdk import TenetBidClient

    client = TenetBidClient(api_key='tb_demo_key_2025', base_url='http://localhost:3000/api/v1')

    # 1. Create session
    session = client.create_session('Bridge Construction Tender')

    # 2. Upload tender document
    client.upload_document(session['id'], 'tender-result.pdf', 'tender')

    # 3. Run analysis
    analysis = client.analyze(session['id'])
    print(f"Found {analysis['submissions']} bidders")
    print(f"Confidence: {analysis['averageConfidence']}")

    # 4. Prepare requirements compliance doc
    doc = client.prepare_requirements_doc(session['id'], {
        'applicantName': 'Acme Construction Ltd',
    })
    print(f"Compliance: {doc['summary']['compliant']}/{doc['summary']['total']}")
"""

import requests
import os
from typing import Optional, List, Dict, Any


class TenetBidClient:
    """Client for the TenetBid AI Agent REST API."""

    def __init__(self, api_key: str, base_url: str = 'http://localhost:3000/api/v1'):
        """
        Initialize the client.

        Args:
            api_key: Your API key (demo: tb_demo_key_2025)
            base_url: Base URL of the TenetBid API
        """
        self.api_key = api_key
        self.base_url = base_url.rstrip('/')
        self.headers = {'X-API-Key': api_key}

    def _request(self, method: str, path: str, **kwargs) -> Any:
        """Make an authenticated request."""
        url = f"{self.base_url}{path}"
        headers = {**self.headers, **kwargs.pop('headers', {})}
        res = requests.request(method, url, headers=headers, **kwargs)
        if not res.ok:
            try:
                error = res.json()
            except:
                error = {'error': res.text}
            raise Exception(f"TenetBid API error ({res.status_code}): {error.get('error', error.get('message', res.text))}")
        return res.json()

    # ============ Sessions ============

    def list_sessions(self, limit: int = 50) -> List[Dict]:
        """List all sessions."""
        data = self._request('GET', f'/sessions?limit={limit}')
        return data.get('sessions', [])

    def create_session(self, title: str = 'API Tender Review') -> Dict:
        """Create a new session."""
        return self._request('POST', '/sessions',
                             json={'title': title},
                             headers={'Content-Type': 'application/json'})

    def get_session(self, session_id: str) -> Dict:
        """Get session details with documents, analyses, artifacts."""
        return self._request('GET', f'/sessions/{session_id}')

    def delete_session(self, session_id: str) -> Dict:
        """Delete a session."""
        return self._request('DELETE', f'/sessions/{session_id}')

    # ============ Documents ============

    def list_documents(self, session_id: str) -> List[Dict]:
        """List documents in a session."""
        data = self._request('GET', f'/sessions/{session_id}/documents')
        return data.get('documents', [])

    def upload_document(self, session_id: str, file_path: str,
                        category: str = 'reference') -> List[Dict]:
        """
        Upload a document to a session.

        Args:
            session_id: Session ID
            file_path: Path to the file to upload
            category: 'tender' | 'submission' | 'reference' | 'support'
        """
        with open(file_path, 'rb') as f:
            files = {'files': f}
            data = {'category': category}
            return self._request('POST', f'/sessions/{session_id}/documents',
                                 files=files, data=data)

    # ============ Analysis ============

    def analyze(self, session_id: str, categories: Optional[List[str]] = None) -> Dict:
        """
        Run AI tender analysis on the session's documents.
        Extracts bidders, metadata, key terms with confidence scoring.

        Args:
            session_id: Session ID
            categories: Doc categories to analyze (default: tender, submission, reference)
        """
        body = {'categories': categories} if categories else {}
        return self._request('POST', f'/sessions/{session_id}/analyze',
                             json=body,
                             headers={'Content-Type': 'application/json'})

    # ============ Document Preparation ============

    def prepare_requirements_doc(self, session_id: str, applicant_name: str,
                                  applicant_address: str = '',
                                  applicant_contact: str = '',
                                  extra_instructions: str = '') -> Dict:
        """
        Prepare a requirements compliance document.
        Extracts every tender requirement and generates a compliance matrix
        with your responses, evidence, and gaps. Returns a DOCX artifact.

        Args:
            session_id: Session ID
            applicant_name: Your company name (required)
            applicant_address: Your address (optional)
            applicant_contact: Your contact info (optional)
            extra_instructions: Extra instructions for the AI (optional)
        """
        body = {
            'applicantName': applicant_name,
            'applicantAddress': applicant_address,
            'applicantContact': applicant_contact,
            'extraInstructions': extra_instructions,
        }
        return self._request('POST', f'/sessions/{session_id}/prepare',
                             json=body,
                             headers={'Content-Type': 'application/json'})

    # ============ Artifacts ============

    def list_artifacts(self, session_id: str) -> List[Dict]:
        """List all generated artifacts (Excel, DOCX) in a session."""
        data = self._request('GET', f'/sessions/{session_id}/artifacts')
        return data.get('artifacts', [])

    def download_artifact(self, session_id: str, filename: str, save_path: str) -> str:
        """
        Download an artifact file to disk.

        Args:
            session_id: Session ID
            filename: Artifact filename
            save_path: Where to save the file
        """
        url = f"{self.base_url.replace('/api/v1', '')}/generated/{session_id}/{filename}"
        res = requests.get(url, headers=self.headers)
        if not res.ok:
            raise Exception(f"Download failed: {res.status_code}")
        with open(save_path, 'wb') as f:
            f.write(res.content)
        return save_path


# ============ Convenience ============

def from_env() -> TenetBidClient:
    """Create a client from environment variables."""
    api_key = os.environ.get('TENETBID_API_KEY')
    if not api_key:
        raise Exception('TENETBID_API_KEY environment variable is not set')
    base_url = os.environ.get('TENETBID_BASE_URL', 'http://localhost:3000/api/v1')
    return TenetBidClient(api_key=api_key, base_url=base_url)


# ============ Example Usage ============

if __name__ == '__main__':
    client = TenetBidClient(
        api_key='tb_demo_key_2025',
        base_url='http://localhost:3000/api/v1',
    )

    # 1. Create session
    session = client.create_session('Bridge Construction Tender')
    session_id = session['session']['id']
    print(f"Session: {session_id}")

    # 2. Upload tender document
    client.upload_document(session_id, 'tender-result.pdf', 'tender')

    # 3. Run analysis
    analysis = client.analyze(session_id)
    print(f"Found {analysis['submissions']} bidders")
    print(f"Confidence: {analysis['averageConfidence']}")
    print(f"Excel: {analysis['excelArtifact']['downloadUrl']}")

    # 4. Prepare requirements compliance doc
    doc = client.prepare_requirements_doc(
        session_id,
        applicant_name='Acme Construction Ltd',
        extra_instructions='Emphasize our 15 years of bridge building experience',
    )
    print(f"Requirements: {doc['summary']['compliant']}/{doc['summary']['total']} compliant")
    print(f"DOCX: {doc['downloadUrl']}")
