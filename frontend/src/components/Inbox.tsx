"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Mail, Bell, Send, X, User as UserIcon, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { messageApi, notificationApi, Message, Notification } from "@/lib/api";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";

interface InboxProps {
	onClose: () => void;
	onUpdate: () => void;
}

export default function Inbox({ onClose, onUpdate }: InboxProps) {
	const { user } = useAuth();
	const router = useRouter();
	const [activeTab, setActiveTab] = useState<"messages" | "notifications">("messages");
	const [messages, setMessages] = useState<Message[]>([]);
	const [notifications, setNotifications] = useState<Notification[]>([]);
	const [loading, setLoading] = useState(true);
	const [selectedConversation, setSelectedConversation] = useState<{
		userId: number;
		userName: string;
	} | null>(null);
	const [conversationMessages, setConversationMessages] = useState<Message[]>([]);
	const [newMessage, setNewMessage] = useState("");
	const [sending, setSending] = useState(false);
	const messagesEndRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		loadData();
		// Reset conversation when switching tabs
		if (activeTab !== "messages") {
			setSelectedConversation(null);
		}
	}, [activeTab]);

	const loadData = async () => {
		try {
			setLoading(true);
			if (activeTab === "messages") {
				// Get both received and sent messages to build conversation list
				const [received, sent] = await Promise.all([
					messageApi.getReceivedMessages(),
					messageApi.getSentMessages(),
				]);
				// Combine all messages for conversation view
				setMessages([...received, ...sent]);
				
				// If a conversation is selected, reload it
				if (selectedConversation) {
					loadConversation(selectedConversation.userId);
				}
			} else {
				const notifs = await notificationApi.getNotifications();
				setNotifications(notifs);
			}
		} catch (error) {
			console.error("Error loading data:", error);
			toast.error("Failed to load inbox");
		} finally {
			setLoading(false);
		}
	};

	const loadConversation = async (userId: number, merge = false) => {
		try {
			const conversation = await messageApi.getConversation(userId);
			const sorted = conversation.sort(
				(a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
			);
			
			// Always merge with existing messages to keep them visible while loading
			// This preserves optimistic updates and prevents messages from disappearing
			setConversationMessages(prevMessages => {
				// On initial load (no previous messages), just set the sorted messages
				if (prevMessages.length === 0 && !merge) {
					return sorted;
				}
				// Otherwise, merge to preserve existing messages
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
						setConversationMessages(prevMessages => 
							prevMessages.map(m => 
								m.id === msg.id ? { ...m, is_read: true } : m
							)
						);
						// Also update the messages list for conversation list display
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
			
			// Scroll to bottom
			setTimeout(() => {
				messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
			}, 100);
		} catch (error) {
			console.error("Error loading conversation:", error);
			toast.error("Failed to load conversation");
		}
	};

	const handleSelectConversation = async (userId: number, userName: string) => {
		setSelectedConversation({ userId, userName });
		await loadConversation(userId, false);
	};

	const handleSendMessage = async () => {
		if (!newMessage.trim() || !selectedConversation) {
			return;
		}

		const messageContent = newMessage.trim();
		setNewMessage("");

		try {
			setSending(true);
			// Send message and get the created message back
			const sentMessage = await messageApi.sendMessage({
				recipient_id: selectedConversation.userId,
				subject: null,
				content: messageContent,
			});
			
			// Add the sent message to the local state immediately
			setConversationMessages(prevMessages => {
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
			
			// Also add to messages list for conversation list display
			setMessages(prevMessages => {
				if (prevMessages.some(m => m.id === sentMessage.id)) {
					return prevMessages;
				}
				return [...prevMessages, sentMessage];
			});
			
			// Silently reload conversation in background to ensure we have the latest data
			loadConversation(selectedConversation.userId, true).catch(err => {
				console.error("Error reloading conversation:", err);
			});
			loadData().catch(err => {
				console.error("Error reloading data:", err);
			});
			onUpdate();
		} catch (error) {
			// Restore message on error
			setNewMessage(messageContent);
			console.error("Error sending message:", error);
			toast.error("Failed to send message");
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

	// Get unique conversations from messages
	const getConversations = () => {
		if (!user) return [];
		
		const conversationMap = new Map<number, { userId: number; userName: string; lastMessage: Message; unreadCount: number }>();
		
		messages.forEach((message) => {
			const otherUserId = message.sender_id === user.id ? message.recipient_id : message.sender_id;
			const otherUserName = message.sender_id === user.id 
				? (message.recipient_name || `User ${otherUserId}`)
				: (message.sender_name || `User ${otherUserId}`);
			
			if (!conversationMap.has(otherUserId)) {
				conversationMap.set(otherUserId, {
					userId: otherUserId,
					userName: otherUserName,
					lastMessage: message,
					unreadCount: 0,
				});
			}
			
			const conv = conversationMap.get(otherUserId)!;
			// Update if this message is more recent
			if (new Date(message.created_at) > new Date(conv.lastMessage.created_at)) {
				conv.lastMessage = message;
			}
			// Count unread messages
			if (!message.is_read && message.recipient_id === user.id) {
				conv.unreadCount++;
			}
		});
		
		// Sort by last message time (most recent first)
		return Array.from(conversationMap.values()).sort(
			(a, b) => new Date(b.lastMessage.created_at).getTime() - new Date(a.lastMessage.created_at).getTime()
		);
	};

	const handleMarkAsRead = async (id: number, type: "message" | "notification") => {
		try {
			if (type === "message") {
				const updatedMessage = await messageApi.markAsRead(id);
				// Update local state immediately
				setConversationMessages(prevMessages => 
					prevMessages.map(m => 
						m.id === id ? { ...m, is_read: true } : m
					)
				);
				setMessages(prevMessages => 
					prevMessages.map(m => 
						m.id === id ? { ...m, is_read: true } : m
					)
				);
			} else {
				const updatedNotification = await notificationApi.markAsRead(id);
				// Update local state immediately
				setNotifications(prevNotifs => 
					prevNotifs.map(n => 
						n.id === id ? { ...n, is_read: true } : n
					)
				);
			}
			// Reload in background to ensure consistency
			loadData().catch(err => {
				console.error("Error reloading data:", err);
			});
			onUpdate();
		} catch (error) {
			console.error("Error marking as read:", error);
		}
	};

	const handleDelete = async (id: number, type: "message" | "notification") => {
		try {
			if (type === "message") {
				await messageApi.deleteMessage(id);
			} else {
				await notificationApi.deleteNotification(id);
			}
			await loadData();
			onUpdate();
			toast.success("Deleted successfully");
		} catch (error) {
			console.error("Error deleting:", error);
			toast.error("Failed to delete");
		}
	};


	const getNotificationIcon = (type: string | null | undefined) => {
		switch (type) {
			case "bid_outbid":
				return "📉";
			case "bid_won":
				return "🎉";
			case "bid_lost":
				return "❌";
			case "auction_ended":
				return "⏰";
			default:
				return "🔔";
		}
	};

	return (
		<div className="bg-gray-900 text-white">
			{/* Header */}
			<div className="flex items-center justify-between p-4 border-b border-gray-700">
				<div className="flex gap-2">
					<button
						onClick={() => setActiveTab("messages")}
						className={`px-4 py-2 rounded-lg cursor-pointer font-medium transition-colors ${
							activeTab === "messages"
								? "bg-blue-600 text-white"
								: "bg-gray-800 text-gray-300 hover:bg-gray-700"
						}`}
					>
						<Mail className="h-4 w-4 inline mr-2" />
						Messages
					</button>
					<button
						onClick={() => setActiveTab("notifications")}
						className={`px-4 py-2 rounded-lg cursor-pointer font-medium transition-colors ${
							activeTab === "notifications"
								? "bg-blue-600 text-white"
								: "bg-gray-800 text-gray-300 hover:bg-gray-700"
						}`}
					>
						<Bell className="h-4 w-4 inline mr-2" />
						Notifications
					</button>
				</div>
				<Button
					variant="ghost"
					size="icon"
					onClick={onClose}
					className="text-white cursor-pointer hover:bg-gray-800"
				>
					<X className="h-4 w-4" />
				</Button>
			</div>

			{/* Content */}
			<div className="flex flex-col h-[500px]">
				{loading ? (
					<div className="p-8 text-center text-gray-400">Loading...</div>
				) : activeTab === "messages" ? (
					selectedConversation ? (
						// Chat View
						<div className="flex flex-col h-full">
							{/* Chat Header */}
							<div className="flex items-center gap-3 p-4 border-b border-gray-700 bg-gray-800">
								<Button
									variant="ghost"
									size="icon"
									onClick={() => setSelectedConversation(null)}
									className="text-white cursor-pointer hover:bg-gray-700"
								>
									<ArrowLeft className="h-4 w-4" />
								</Button>
								<div className="w-8 h-8 rounded-full bg-gray-700 flex items-center justify-center">
									<UserIcon className="h-4 w-4 text-gray-400" />
								</div>
								<div className="flex-1">
									<h3 className="font-semibold text-white">{selectedConversation.userName}</h3>
								</div>
							</div>

							{/* Messages */}
							<div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-900">
								{conversationMessages.length === 0 ? (
									<div className="text-center text-gray-400 py-8">
										No messages yet. Start the conversation!
									</div>
								) : (
									conversationMessages.map((message) => {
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
									})
								)}
								<div ref={messagesEndRef} />
							</div>

							{/* Input */}
							<div className="p-4 border-t border-gray-700 bg-gray-800">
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
										className="bg-blue-600 cursor-pointer hover:bg-blue-700 text-white"
									>
										<Send className="h-4 w-4" />
									</Button>
								</div>
							</div>
						</div>
					) : (
						// Conversations List
						<div className="flex-1 overflow-y-auto">
							{getConversations().length === 0 ? (
								<div className="p-8 text-center text-gray-400">No conversations</div>
							) : (
								<div className="divide-y divide-gray-700">
									{getConversations().map((conv) => (
										<div
											key={conv.userId}
											className="p-4 hover:bg-gray-800 cursor-pointer"
											onClick={() => handleSelectConversation(conv.userId, conv.userName)}
										>
											<div className="flex items-center gap-3">
												<div className="w-10 h-10 rounded-full bg-gray-700 flex items-center justify-center flex-shrink-0">
													<UserIcon className="h-5 w-5 text-gray-400" />
												</div>
												<div className="flex-1 min-w-0">
													<div className="flex items-center gap-2 mb-1">
														<span className="font-semibold text-white truncate">
															{conv.userName}
														</span>
														{conv.unreadCount > 0 && (
															<span className="bg-blue-500 text-white text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center flex-shrink-0">
																{conv.unreadCount}
															</span>
														)}
													</div>
													<div className="text-sm text-gray-400 truncate">
														{conv.lastMessage.content}
													</div>
													<div className="text-xs text-gray-500 mt-1">
														{new Date(conv.lastMessage.created_at).toLocaleDateString()}
													</div>
												</div>
											</div>
										</div>
									))}
								</div>
							)}
						</div>
					)
				) : (
					<div>
						{notifications.length === 0 ? (
							<div className="p-8 text-center text-gray-400">No notifications</div>
						) : (
							<div className="divide-y divide-gray-700">
								{notifications.map((notification) => (
									<div
										key={notification.id}
										className={`p-4 hover:bg-gray-800 cursor-pointer ${
											!notification.is_read ? "bg-gray-800/50" : ""
										}`}
										onClick={() => {
											handleMarkAsRead(notification.id, "notification");
											if (notification.related_auction_id) {
												router.push(`/auction/${notification.related_auction_id}`);
												onClose();
											}
										}}
									>
										<div className="flex items-start justify-between">
											<div className="flex-1">
												<div className="flex items-center gap-2 mb-1">
													<span className="text-lg">
														{getNotificationIcon(notification.type)}
													</span>
													{!notification.is_read && (
														<span className="h-2 w-2 bg-blue-500 rounded-full"></span>
													)}
												</div>
												<div className="text-sm text-gray-300">{notification.message}</div>
												<div className="text-xs text-gray-500 mt-1">
													{new Date(notification.created_at).toLocaleDateString()}
												</div>
											</div>
											<Button
												variant="ghost"
												size="icon"
												onClick={(e) => {
													e.stopPropagation();
													handleDelete(notification.id, "notification");
												}}
												className="text-gray-400 hover:text-red-400"
											>
												<X className="h-4 w-4" />
											</Button>
										</div>
									</div>
								))}
							</div>
						)}
					</div>
				)}
			</div>
		</div>
	);
}

