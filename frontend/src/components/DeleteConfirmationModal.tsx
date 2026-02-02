"use client";

import { AlertTriangle, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface DeleteConfirmationModalProps {
	isOpen: boolean;
	onClose: () => void;
	onConfirm: () => void;
	title: string;
	message?: string;
	isDeleting?: boolean;
}

export default function DeleteConfirmationModal({
	isOpen,
	onClose,
	onConfirm,
	title,
	message,
	isDeleting = false,
}: DeleteConfirmationModalProps) {
	if (!isOpen) return null;

	const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
		if (e.target === e.currentTarget && !isDeleting) {
			onClose();
		}
	};

	return (
		<div
			className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4"
			onClick={handleBackdropClick}
		>
			<div className="bg-gray-900 rounded-lg shadow-2xl w-full max-w-md border border-gray-700">
				{/* Header */}
				<div className="flex items-center justify-between p-6 border-b border-gray-700 bg-gray-800 rounded-t-lg">
					<div className="flex items-center gap-3">
						<div className="w-10 h-10 rounded-full bg-red-900/30 flex items-center justify-center border border-red-700/50">
							<AlertTriangle className="h-5 w-5 text-red-400" />
						</div>
						<h2 className="text-xl font-semibold text-white">{title.includes("Delete") ? title : `Delete ${title}`}</h2>
					</div>
					{!isDeleting && (
						<Button
							variant="ghost"
							size="icon"
							onClick={onClose}
							className="text-white cursor-pointer hover:bg-gray-700"
						>
							<X className="h-5 w-5" />
						</Button>
					)}
				</div>

				{/* Content */}
				<div className="p-6 space-y-4">
					<div className="space-y-2">
						<p className="text-gray-300 text-base">
							{message || "Are you sure you want to delete this item?"}
						</p>
						{title && !message && (
							<div className="mt-3 p-3 bg-gray-800 rounded-md border border-gray-700">
								<p className="text-sm text-gray-400 mb-1">Item:</p>
								<p className="text-white font-medium">{title}</p>
							</div>
						)}
					</div>
					<div className="bg-red-900/20 border border-red-800/50 rounded-md p-3 mt-4">
						<p className="text-sm text-red-300">
							⚠️ This action cannot be undone.
						</p>
					</div>
				</div>

				{/* Footer */}
				<div className="flex items-center justify-end gap-3 p-6 border-t border-gray-700 bg-gray-800 rounded-b-lg">
					<Button
						variant="ghost"
						onClick={onClose}
						disabled={isDeleting}
						className="text-white cursor-pointer hover:bg-gray-700"
					>
						Cancel
					</Button>
					<Button
						onClick={onConfirm}
						disabled={isDeleting}
						className="bg-red-600 hover:bg-red-700 cursor-pointer text-white disabled:opacity-50"
					>
						{isDeleting ? "Deleting..." : "Delete"}
					</Button>
				</div>
			</div>
		</div>
	);
}

