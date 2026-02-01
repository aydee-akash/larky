import React, { useRef, useState } from 'react';

export interface AttachedFile {
    id: string;
    name: string;
    size: number;
    mimeType: string;
    data: Uint8Array;
    thumbnail?: string;
    uploadedAt: Date;
    status: 'uploading' | 'uploaded' | 'error';
}

export interface FileMessageData {
    type: 'file';
    fileId: string;
    fileName: string;
    fileSize: number;
    mimeType: string;
    dataBase64: string;
    thumbnail?: string;
}

// File type icons
const fileIcons: Record<string, string> = {
    'image': '🖼️',
    'video': '🎬',
    'audio': '🎵',
    'application/pdf': '📄',
    'application/zip': '📦',
    'application/x-rar': '📦',
    'text': '📝',
    'application/json': '📋',
    'default': '📎',
};

function getFileIcon(mimeType: string): string {
    if (mimeType.startsWith('image/')) return fileIcons['image'];
    if (mimeType.startsWith('video/')) return fileIcons['video'];
    if (mimeType.startsWith('audio/')) return fileIcons['audio'];
    if (mimeType.startsWith('text/')) return fileIcons['text'];
    return fileIcons[mimeType] || fileIcons['default'];
}

function formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

// Parse file message from string content
export function parseFileMessage(content: string): FileMessageData | null {
    if (!content.startsWith('[FILE:')) return null;

    try {
        const jsonStart = content.indexOf('{');
        const jsonEnd = content.lastIndexOf('}');
        if (jsonStart === -1 || jsonEnd === -1) return null;

        const jsonStr = content.slice(jsonStart, jsonEnd + 1);
        const data = JSON.parse(jsonStr);

        if (data.type === 'file') {
            return data as FileMessageData;
        }
    } catch (e) {
        console.error('Failed to parse file message:', e);
    }
    return null;
}

// Create file message string
export function createFileMessage(file: AttachedFile): string {
    const data: FileMessageData = {
        type: 'file',
        fileId: file.id,
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.mimeType,
        dataBase64: Buffer.from(file.data).toString('base64'),
        thumbnail: file.thumbnail,
    };
    return `[FILE:${file.name}]${JSON.stringify(data)}`;
}

interface FileUploadButtonProps {
    onFileSelect: (file: AttachedFile) => void;
    disabled?: boolean;
    maxSizeMB?: number;
}

export const FileUploadButton: React.FC<FileUploadButtonProps> = ({
    onFileSelect,
    disabled = false,
    maxSizeMB = 5,
}) => {
    const inputRef = useRef<HTMLInputElement>(null);
    const [isProcessing, setIsProcessing] = useState(false);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Check file size
        const maxBytes = maxSizeMB * 1024 * 1024;
        if (file.size > maxBytes) {
            alert(`File too large. Maximum size is ${maxSizeMB}MB`);
            return;
        }

        setIsProcessing(true);

        try {
            const arrayBuffer = await file.arrayBuffer();
            const data = new Uint8Array(arrayBuffer);

            // Generate thumbnail for images
            let thumbnail: string | undefined;
            if (file.type.startsWith('image/')) {
                thumbnail = await generateThumbnail(file);
            }

            const attachedFile: AttachedFile = {
                id: `file-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                name: file.name,
                size: file.size,
                mimeType: file.type || 'application/octet-stream',
                data,
                thumbnail,
                uploadedAt: new Date(),
                status: 'uploaded',
            };

            onFileSelect(attachedFile);
        } catch (error) {
            console.error('Error processing file:', error);
            alert('Failed to process file');
        } finally {
            setIsProcessing(false);
            if (inputRef.current) {
                inputRef.current.value = '';
            }
        }
    };

    return (
        <>
            <input
                ref={inputRef}
                type="file"
                onChange={handleFileChange}
                style={{ display: 'none' }}
                accept="*/*"
            />
            <button
                onClick={() => inputRef.current?.click()}
                disabled={disabled || isProcessing}
                style={{
                    background: 'var(--bg-hover)',
                    border: 'none',
                    borderRadius: 'var(--radius-full)',
                    padding: '8px 12px',
                    cursor: disabled || isProcessing ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    color: 'var(--text-secondary)',
                    fontSize: 14,
                    opacity: disabled || isProcessing ? 0.5 : 1,
                }}
                title="Attach file"
            >
                {isProcessing ? '...' : '📎'}
            </button>
        </>
    );
};

async function generateThumbnail(file: File, maxSize: number = 100): Promise<string> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');

        img.onload = () => {
            let width = img.width;
            let height = img.height;

            if (width > height) {
                if (width > maxSize) {
                    height = Math.round(height * maxSize / width);
                    width = maxSize;
                }
            } else {
                if (height > maxSize) {
                    width = Math.round(width * maxSize / height);
                    height = maxSize;
                }
            }

            canvas.width = width;
            canvas.height = height;
            ctx?.drawImage(img, 0, 0, width, height);

            resolve(canvas.toDataURL('image/jpeg', 0.7));
        };

        img.onerror = reject;
        img.src = URL.createObjectURL(file);
    });
}

interface FilePreviewProps {
    file: FileMessageData;
    isOwn?: boolean;
    onDownload?: () => void;
}

export const FilePreview: React.FC<FilePreviewProps> = ({
    file,
    isOwn = false,
    onDownload,
}) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const isImage = file.mimeType.startsWith('image/');

    const handleDownload = () => {
        try {
            const binaryData = Uint8Array.from(atob(file.dataBase64), c => c.charCodeAt(0));
            const blob = new Blob([binaryData], { type: file.mimeType });
            const url = URL.createObjectURL(blob);

            const a = document.createElement('a');
            a.href = url;
            a.download = file.fileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            onDownload?.();
        } catch (error) {
            console.error('Download failed:', error);
            alert('Failed to download file');
        }
    };

    const getImageDataUrl = () => {
        try {
            return `data:${file.mimeType};base64,${file.dataBase64}`;
        } catch {
            return file.thumbnail || '';
        }
    };

    return (
        <div
            style={{
                background: isOwn ? 'rgba(99, 102, 241, 0.1)' : 'var(--bg-hover)',
                borderRadius: 'var(--radius-md)',
                padding: 12,
                maxWidth: 280,
                border: `1px solid ${isOwn ? 'rgba(99, 102, 241, 0.3)' : 'var(--border-color)'}`,
            }}
        >
            {/* Image Preview */}
            {isImage && (
                <div
                    onClick={() => setIsExpanded(!isExpanded)}
                    style={{
                        cursor: 'pointer',
                        marginBottom: 8,
                        borderRadius: 'var(--radius-sm)',
                        overflow: 'hidden',
                    }}
                >
                    <img
                        src={isExpanded ? getImageDataUrl() : (file.thumbnail || getImageDataUrl())}
                        alt={file.fileName}
                        style={{
                            width: '100%',
                            maxHeight: isExpanded ? 400 : 150,
                            objectFit: 'contain',
                            background: 'var(--bg-card)',
                        }}
                    />
                </div>
            )}

            {/* File Info */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ fontSize: 28 }}>
                    {getFileIcon(file.mimeType)}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{
                        fontSize: 13,
                        fontWeight: 500,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                    }}>
                        {file.fileName}
                    </div>
                    <div style={{
                        fontSize: 11,
                        color: 'var(--text-muted)',
                    }}>
                        {formatFileSize(file.fileSize)}
                    </div>
                </div>
                <button
                    onClick={handleDownload}
                    style={{
                        background: 'var(--primary)',
                        border: 'none',
                        borderRadius: 'var(--radius-full)',
                        padding: '6px 12px',
                        color: 'white',
                        fontSize: 12,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                    }}
                >
                    <span>Download</span>
                </button>
            </div>
        </div>
    );
};

interface FilePendingPreviewProps {
    file: AttachedFile;
    onRemove: () => void;
}

export const FilePendingPreview: React.FC<FilePendingPreviewProps> = ({
    file,
    onRemove,
}) => {
    const isImage = file.mimeType.startsWith('image/');

    return (
        <div
            style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                background: 'var(--bg-card)',
                borderRadius: 'var(--radius-md)',
                padding: 10,
                border: '1px solid var(--border-color)',
            }}
        >
            {isImage && file.thumbnail ? (
                <img
                    src={file.thumbnail}
                    alt={file.name}
                    style={{
                        width: 40,
                        height: 40,
                        objectFit: 'cover',
                        borderRadius: 'var(--radius-sm)',
                    }}
                />
            ) : (
                <div style={{ fontSize: 24 }}>
                    {getFileIcon(file.mimeType)}
                </div>
            )}

            <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{
                    fontSize: 12,
                    fontWeight: 500,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                }}>
                    {file.name}
                </div>
                <div style={{
                    fontSize: 11,
                    color: 'var(--text-muted)',
                }}>
                    {formatFileSize(file.size)}
                </div>
            </div>

            <button
                onClick={onRemove}
                style={{
                    background: 'rgba(239, 68, 68, 0.2)',
                    border: 'none',
                    borderRadius: 'var(--radius-full)',
                    width: 24,
                    height: 24,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    color: '#ef4444',
                    fontSize: 14,
                }}
            >
                ×
            </button>
        </div>
    );
};

export default FileUploadButton;
