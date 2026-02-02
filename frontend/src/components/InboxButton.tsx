"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Mail, Bell } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { messageApi, notificationApi, Message, Notification } from "@/lib/api";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import Inbox from "./Inbox";

export default function InboxButton() {
	const { isAuthenticated } = useAuth();
	const [unreadCount, setUnreadCount] = useState(0);
	const [isOpen, setIsOpen] = useState(false);

	useEffect(() => {
		if (isAuthenticated) {
			loadUnreadCount();
			// Refresh unread count every 30 seconds
			const interval = setInterval(loadUnreadCount, 30000);
			return () => clearInterval(interval);
		}
	}, [isAuthenticated]);

	const loadUnreadCount = async () => {
		try {
			const [messageCount, notifications] = await Promise.allSettled([
				messageApi.getUnreadCount(),
				notificationApi.getNotifications(),
			]);
			
			let totalUnread = 0;
			
			// Handle message count
			if (messageCount.status === "fulfilled") {
				totalUnread += messageCount.value.count;
			} else {
				console.error("Error loading message count:", messageCount.reason);
			}
			
			// Handle notifications
			if (notifications.status === "fulfilled") {
				const unreadNotifications = notifications.value.filter((n) => !n.is_read).length;
				totalUnread += unreadNotifications;
			} else {
				console.error("Error loading notifications:", notifications.reason);
			}
			
			setUnreadCount(totalUnread);
		} catch (error) {
			// Fallback error handling
			console.error("Error loading unread count:", error);
			setUnreadCount(0);
		}
	};

	if (!isAuthenticated) {
		return null;
	}

	return (
		<DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
			<DropdownMenuTrigger asChild>
				<Button
					variant="ghost"
					size="icon"
					className="text-white hover:bg-white/20 rounded-full cursor-pointer relative"
					aria-label="Inbox"
				>
					<Mail className="h-5 w-5" />
					{unreadCount > 0 && (
						<span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center">
							{unreadCount > 9 ? "9+" : unreadCount}
						</span>
					)}
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-96 max-h-[600px] p-0">
				<Inbox onClose={() => setIsOpen(false)} onUpdate={loadUnreadCount} />
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

