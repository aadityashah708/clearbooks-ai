'use client';

import { useEffect, useState, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Upload, FileText, Loader2, CheckCircle, XCircle } from 'lucide-react';
import { useDropzone } from 'react-dropzone';

interface DocumentRow {
  id: string;
  type: string;
  original_name: string | null;
  status: string;
  extracted_data: Record<string, unknown> | null;
  created_at: string;
}

const statusConfig: Record<string, { icon: React.ReactNode; color: string }> = {
  pending: {
    icon: <Loader2 className="h-4 w-4 animate-spin" />,
    color: 'bg-slate-500/10 text-slate-400 border-slate-500/30',
  },
  processing: {
    icon: <Loader2 className="h-4 w-4 animate-spin" />,
    color: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
  },
  processed: {
    icon: <CheckCircle className="h-4 w-4" />,
    color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  },
  failed: {
    icon: <XCircle className="h-4 w-4" />,
    color: 'bg-red-500/10 text-red-400 border-red-500/30',
  },
};

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<DocumentRow | null>(null);
  const [uploading, setUploading] = useState(false);
  const supabase = createClient();

  useEffect(() => {
    loadDocuments();
  }, []);

  async function loadDocuments() {
    const { data } = await supabase
      .from('documents')
      .select('*')
      .order('created_at', { ascending: false });
    setDocuments(data ?? []);
  }

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    setUploading(true);
    for (const file of acceptedFiles) {
      const formData = new FormData();
      formData.append('file', file);

      let type = 'receipt';
      if (file.name.toLowerCase().includes('invoice')) type = 'invoice';
      if (file.name.toLowerCase().includes('statement'))
        type = 'bank_statement';
      if (file.name.toLowerCase().includes('payslip')) type = 'payslip';

      formData.append('type', type);

      await fetch('/api/documents/upload', {
        method: 'POST',
        body: formData,
      });
    }
    setUploading(false);
    loadDocuments();
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'image/png': ['.png'],
      'image/jpeg': ['.jpg', '.jpeg'],
    },
    maxSize: 10 * 1024 * 1024,
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">Documents</h1>

      {/* Upload Dropzone */}
      <Card className="border-slate-800 bg-slate-900/50">
        <CardContent className="p-6">
          <div
            {...getRootProps()}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-10 transition-colors ${
              isDragActive
                ? 'border-emerald-500 bg-emerald-500/5'
                : 'border-slate-700 hover:border-slate-600'
            }`}
          >
            <input {...getInputProps()} />
            {uploading ? (
              <Loader2 className="mb-3 h-10 w-10 animate-spin text-emerald-400" />
            ) : (
              <Upload className="mb-3 h-10 w-10 text-slate-500" />
            )}
            <p className="text-sm text-slate-400">
              {isDragActive
                ? 'Drop files here...'
                : 'Drag & drop invoices, receipts, or bank statements'}
            </p>
            <p className="mt-1 text-xs text-slate-600">
              PDF, PNG, JPG — max 10MB
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Document Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {documents.map((doc) => {
          const config = statusConfig[doc.status] ?? statusConfig.pending;
          return (
            <Card
              key={doc.id}
              className="cursor-pointer border-slate-800 bg-slate-900/50 transition-colors hover:border-slate-700"
              onClick={() => setSelectedDoc(doc)}
            >
              <CardContent className="p-4">
                <div className="mb-3 flex h-20 items-center justify-center rounded-lg bg-slate-800/50">
                  <FileText className="h-8 w-8 text-slate-500" />
                </div>
                <div className="flex items-start justify-between">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-white">
                      {doc.original_name ?? 'Document'}
                    </p>
                    <p className="text-xs text-slate-500">
                      {new Date(doc.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <Badge variant="outline" className={config.color}>
                    <span className="mr-1">{config.icon}</span>
                    {doc.status}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {documents.length === 0 && (
        <p className="py-12 text-center text-slate-500">
          No documents uploaded yet. Use the dropzone above to get started.
        </p>
      )}

      {/* Document Detail Sheet */}
      <Sheet
        open={!!selectedDoc}
        onOpenChange={() => setSelectedDoc(null)}
      >
        <SheetContent className="w-[500px] border-slate-800 bg-slate-950 text-white">
          <SheetHeader>
            <SheetTitle className="text-white">
              {selectedDoc?.original_name ?? 'Document'}
            </SheetTitle>
          </SheetHeader>
          {selectedDoc?.extracted_data && (
            <div className="mt-6 space-y-4">
              <div>
                <p className="text-xs text-slate-500">Type</p>
                <p className="text-sm text-white">
                  {(selectedDoc.extracted_data as Record<string, unknown>).document_type as string}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Date</p>
                <p className="text-sm text-white">
                  {(selectedDoc.extracted_data as Record<string, unknown>).date as string}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Vendor</p>
                <p className="text-sm text-white">
                  {((selectedDoc.extracted_data as Record<string, unknown>).vendor_name as string) ?? '—'}
                </p>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <p className="text-xs text-slate-500">Net</p>
                  <p className="text-sm text-white">
                    £{(selectedDoc.extracted_data as Record<string, unknown>).net_amount as number}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">VAT</p>
                  <p className="text-sm text-white">
                    £{((selectedDoc.extracted_data as Record<string, unknown>).vat_amount as number) ?? 0}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Total</p>
                  <p className="text-sm font-semibold text-white">
                    £{(selectedDoc.extracted_data as Record<string, unknown>).total_amount as number}
                  </p>
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-500">Suggested Account</p>
                <p className="text-sm text-white">
                  {(selectedDoc.extracted_data as Record<string, unknown>).suggested_account_code as string}{' '}
                  — {(selectedDoc.extracted_data as Record<string, unknown>).suggested_account_name as string}
                </p>
              </div>
              <Button className="w-full bg-emerald-600 hover:bg-emerald-700">
                Approve & Post
              </Button>
            </div>
          )}
          {selectedDoc?.status === 'processing' && (
            <div className="mt-6 flex flex-col items-center py-12">
              <Loader2 className="mb-3 h-8 w-8 animate-spin text-blue-400" />
              <p className="text-sm text-slate-400">
                Processing document...
              </p>
            </div>
          )}
          {selectedDoc?.status === 'failed' && (
            <div className="mt-6 flex flex-col items-center py-12">
              <XCircle className="mb-3 h-8 w-8 text-red-400" />
              <p className="text-sm text-red-400">
                Processing failed. Please try uploading again.
              </p>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
