"use client";

import { useState, useEffect, useRef } from "react";
import { X, Send, User as UserIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { messageApi, Message } from "@/lib/api";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";

interface ChatModalProps {
	isOpen: boolean;
	onClose: () => void;
	otherUserId: number;
	otherUserName: string;
	auctionTitle?: string;
}

export default function ChatModal({
	isOpen,
	onClose,
	otherUserId,
	otherUserName,
	auctionTitle,
}: ChatModalProps) {
	const { user } = useAuth();
	const [messages, setMessages] = useState<Message[]>([]);
	const [newMessage, setNewMessage] = useState("");
	const [loading, setLoading] = useState(false);
	const [initialLoading, setInitialLoading] = useState(true);
	const [sending, setSending] = useState(false);
	const messagesEndRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (isOpen && otherUserId) {
			loadConversation();
		}
	}, [isOpen, otherUserId]);

	useEffect(() => {
		// Auto-scroll to bottom when new messages arrive
		scrollToBottom();
	}, [messages]);

	const scrollToBottom = () => {
		messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
	};

	const loadConversation = async (showLoading = true) => {
		try {
			// Only show loading spinner on initial load when there are no messages
			const isInitialLoad = messages.length === 0;
			if (showLoading && isInitialLoad) {
				setInitialLoading(true);
			} else if (showLoading) {
				setLoading(true);
			}
			
			const conversation = await messageApi.getConversation(otherUserId);
			// Sort by created_at ascending for chronological order
			const sorted = conversation.sort(
				(a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
			);
			
			// Always merge with existing messages to preserve optimistic updates and keep messages visible
			setMessages(prevMessages => {
				// Create a map of existing messages by ID
				const existingMap = new Map(prevMessages.map(m => [m.id, m]));
				// Add or update messages from the server
				sorted.forEach(msg => {
					existingMap.set(msg.id, msg);
				});
				// Convert back to array and sort
				const merged = Array.from(existingMap.values());
				return merged.sort(
					(a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
				);
			});
			
			// Mark unread messages as read and update local state
			for (const msg of sorted) {
				if (!msg.is_read && msg.recipient_id === user?.id) {
					try {
						await messageApi.markAsRead(msg.id);
						// Update local state to reflect read status
						setMessages(prevMessages => 
							prevMessages.map(m => 
								m.id === msg.id ? { ...m, is_read: true } : m
							)
						);
					} catch (e) {
						console.error("Error marking message as read:", e);
					}
				}
			}
		} catch (error) {
			console.error("Error loading conversation:", error);
			if (showLoading) {
				toast.error("Failed to load conversation");
			}
		} finally {
			if (showLoading) {
				setLoading(false);
				setInitialLoading(false);
			}
		}
	};

	const handleSendMessage = async () => {
		if (!newMessage.trim()) {
			return;
		}

		const messageContent = newMessage.trim();
		setNewMessage("");

		try {
			setSending(true);
			// Send message and get the created message back
			const sentMessage = await messageApi.sendMessage({
				recipient_id: otherUserId,
				subject: auctionTitle ? `Re: ${auctionTitle}` : null,
				content: messageContent,
			});
			
			// Add the sent message to the local state immediately
			setMessages(prevMessages => {
				// Check if message already exists (avoid duplicates)
				if (prevMessages.some(m => m.id === sentMessage.id)) {
					return prevMessages;
				}
				// Add new message and sort by created_at
				const updated = [...prevMessages, sentMessage];
				return updated.sort(
					(a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
				);
			});
			
			// Silently reload conversation in background to ensure we have the latest data
			// This handles any edge cases but the message should already be visible
			loadConversation(false).catch(err => {
				console.error("Error reloading conversation:", err);
			});
			
			toast.success("Message sent!");
		} catch (error) {
			// Restore message on error
			setNewMessage(messageContent);
			console.error("Error sending message:", error);
			const errorMessage = error instanceof Error ? error.message : "An unknown error occurred";
			toast.error("Failed to send message", {
				description: errorMessage,
			});
		} finally {
			setSending(false);
		}
	};

	const handleKeyPress = (e: React.KeyboardEvent) => {
		if (e.key === "Enter" && !e.shiftKey) {
			e.preventDefault();
			handleSendMessage();
		}
	};

	if (!isOpen) return null;

	return (
		<div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
			<div className="bg-gray-900 rounded-lg shadow-2xl w-full max-w-2xl h-[80vh] flex flex-col border border-gray-700">
				{/* Header */}
				<div className="flex items-center justify-between p-4 border-b border-gray-700 bg-gray-800 rounded-t-lg">
					<div className="flex items-center gap-3">
						<div className="w-10 h-10 rounded-full bg-gray-700 flex items-center justify-center">
							<UserIcon className="h-5 w-5 text-gray-400" />
						</div>
						<div>
							<h2 className="text-lg font-semibold text-white">{otherUserName}</h2>
							{auctionTitle && (
								<p className="text-xs text-gray-400">{auctionTitle}</p>
							)}
						</div>
					</div>
					<Button
						variant="ghost"
						size="icon"
						onClick={onClose}
						className="text-white cursor-pointer hover:bg-gray-700"
					>
						<X className="h-5 w-5" />
					</Button>
				</div>

				{/* Messages Area */}
				<div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-900">
					{initialLoading ? (
						<div className="text-center text-gray-400 py-8">Loading messages...</div>
					) : messages.length === 0 ? (
						<div className="text-center text-gray-400 py-8">
							No messages yet. Start the conversation!
						</div>
					) : (
						<>
							{messages.map((message) => {
							const isOwnMessage = message.sender_id === user?.id;
							return (
								<div
									key={message.id}
									className={`flex ${isOwnMessage ? "justify-end" : "justify-start"}`}
								>
									<div
										className={`max-w-[70%] rounded-lg px-4 py-2 ${
											isOwnMessage
												? "bg-blue-600 text-white"
												: "bg-gray-800 text-gray-100"
										}`}
									>
										<div className="text-sm whitespace-pre-wrap break-words">
											{message.content}
										</div>
										<div
											className={`text-xs mt-1 ${
												isOwnMessage ? "text-blue-200" : "text-gray-400"
											}`}
										>
											{(() => {
												// Ensure UTC timestamps are parsed correctly
												// Backend stores times in UTC, so if no timezone indicator, treat as UTC
												const timestamp = String(message.created_at);
												// Check if timestamp has timezone indicator (Z, +HH:MM, or -HH:MM)
												const hasTimezone = timestamp.endsWith('Z') || 
													/[\+\-]\d{2}:\d{2}$/.test(timestamp);
												const utcTimestamp = hasTimezone ? timestamp : timestamp + 'Z';
												return new Date(utcTimestamp).toLocaleTimeString([], {
													hour: "2-digit",
													minute: "2-digit",
												});
											})()}
										</div>
									</div>
								</div>
							);
						})}
							{loading && (
								<div className="text-center text-gray-500 text-xs py-2">
									Updating...
								</div>
							)}
							<div ref={messagesEndRef} />
						</>
					)}
				</div>

				{/* Input Area */}
				<div className="p-4 border-t border-gray-700 bg-gray-800 rounded-b-lg">
					<div className="flex gap-2">
						<Input
							value={newMessage}
							onChange={(e) => setNewMessage(e.target.value)}
							onKeyPress={handleKeyPress}
							placeholder="Type a message..."
							className="flex-1 bg-gray-700 border-gray-600 text-white placeholder:text-gray-400"
							disabled={sending}
						/>
						<Button
							onClick={handleSendMessage}
							disabled={sending || !newMessage.trim()}
							className="bg-blue-600 hover:bg-blue-700 cursor-pointer text-white"
						>
							<Send className="h-4 w-4" />
						</Button>
					</div>
				</div>
			</div>
		</div>
	);
}

