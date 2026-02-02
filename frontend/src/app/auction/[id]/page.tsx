"use client";

import { useEffect, useState, useRef, useCallback, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import Image from "next/image";
import { useAuth } from "@/contexts/AuthContext";
import { User as UserIcon, ArrowLeft, Clock, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { auctionApi, bidApi, Auction, Bid, apiClient } from "@/lib/api";
import { toast } from "sonner";
import { CountUp } from "@/components/CountUp";
import { Star, MessageCircle } from "lucide-react";
import { useWebSocket } from "@/hooks/useWebSocket";
import ChatModal from "@/components/ChatModal";
import ReviewModal from "@/components/ReviewModal";
import DeleteConfirmationModal from "@/components/DeleteConfirmationModal";

interface TimeRemaining {
	days: number;
	hours: number;
	minutes: number;
	seconds: number;
}

function CountdownTimer({ endTime }: { endTime: string }) {
	const [timeRemaining, setTimeRemaining] = useState<TimeRemaining>({
		days: 0,
		hours: 0,
		minutes: 0,
		seconds: 0,
	});

	useEffect(() => {
		if (!endTime) {
			console.warn("CountdownTimer: endTime is missing");
			return;
		}

		const calculateTimeRemaining = () => {
			try {
				const now = new Date().getTime();
				// Ensure UTC timestamps are parsed correctly
				// Backend stores times in UTC, so if no timezone indicator, treat as UTC
				const timestamp = String(endTime);
				const hasTimezone = timestamp.endsWith('Z') || 
					/[\+\-]\d{2}:\d{2}$/.test(timestamp);
				const utcTimestamp = hasTimezone ? timestamp : timestamp + 'Z';
				const end = new Date(utcTimestamp).getTime();
				
				// Check if date is valid
				if (isNaN(end)) {
					console.error("Invalid endTime format:", endTime, "Parsed as:", new Date(utcTimestamp));
					setTimeRemaining({ days: 0, hours: 0, minutes: 0, seconds: 0 });
					return;
				}

				const difference = end - now;

				if (difference > 0) {
					const days = Math.floor(difference / (1000 * 60 * 60 * 24));
					const hours = Math.floor(
						(difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)
					);
					const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
					const seconds = Math.floor((difference % (1000 * 60)) / 1000);

					setTimeRemaining({ days, hours, minutes, seconds });
				} else {
					// Auction has ended
					setTimeRemaining({ days: 0, hours: 0, minutes: 0, seconds: 0 });
				}
			} catch (error) {
				console.error("Error calculating time remaining:", error, "endTime:", endTime);
				setTimeRemaining({ days: 0, hours: 0, minutes: 0, seconds: 0 });
			}
		};

		// Log the endTime for debugging
		console.log("CountdownTimer: endTime received:", endTime, "Type:", typeof endTime);
		calculateTimeRemaining();
		const interval = setInterval(calculateTimeRemaining, 1000);

		return () => clearInterval(interval);
	}, [endTime]);

	const isExpired = timeRemaining.days === 0 && timeRemaining.hours === 0 && 
		timeRemaining.minutes === 0 && timeRemaining.seconds === 0;

	return (
		<div className="flex items-center gap-2 text-lg text-white">
			<Clock className="h-5 w-5 text-gray-400" />
			{isExpired ? (
				<span className="text-red-400">Auction has ended</span>
			) : (
				<span>
					Time Remaining: {timeRemaining.days}D {timeRemaining.hours}H {timeRemaining.minutes}Min {timeRemaining.seconds}Sec
				</span>
			)}
		</div>
	);
}

export default function AuctionDetailPage() {
	const params = useParams();
	const router = useRouter();
	const { user, isAuthenticated } = useAuth();
	const [auction, setAuction] = useState<Auction | null>(null);
	const [loading, setLoading] = useState(true);
	const [bidAmount, setBidAmount] = useState("");
	const [placingBid, setPlacingBid] = useState(false);
	const [userBidStatus, setUserBidStatus] = useState<"winning" | "losing" | null>(null);
	const [hasUserBid, setHasUserBid] = useState(false);
	const [showChatModal, setShowChatModal] = useState(false);
	const [showReviewModal, setShowReviewModal] = useState(false);
	const [showDeleteModal, setShowDeleteModal] = useState(false);
	const [deleting, setDeleting] = useState(false);
	const toastShownRef = useRef(false);

	const auctionId = params?.id ? parseInt(params.id as string) : null;
	const isOwnAuction = user && auction && auction.seller_id === user.id;
	const isAdmin = user?.role === "admin";
	
	// Check if user won the auction (auction has ended and user has winning bid)
	const hasUserWonAuction = useMemo(() => {
		if (!auction || !user || isOwnAuction) return false;
		
		// Check if auction has ended
		const now = new Date();
		const endTime = new Date(auction.end_time);
		const isAuctionEnded = endTime <= now || auction.status === "ended";
		
		// User won if auction ended and they have the winning bid
		return isAuctionEnded && userBidStatus === "winning";
	}, [auction, user, isOwnAuction, userBidStatus]);

	// Set up WebSocket connection for real-time bid updates
	const { isConnected, subscribeToAuction, unsubscribeFromAuction } = useWebSocket({
		token: apiClient.getToken(),
		onMessage: (event) => {
			console.log("WebSocket event received:", event);
			
			if (event.type === "bid_placed") {
				// Check if this bid is for the current auction
				const bidAuctionId = event.data.auction_id || event.data.auctionId;
				if (bidAuctionId === auctionId) {
					console.log("Bid placed on current auction, updating...");
					toast.info("New bid placed!", {
						description: `Someone bid $${event.data.amount?.toFixed(2) || 'N/A'}`,
					});
					// Reload auction to get updated current_bid
					loadAuction();
				}
			} else if (event.type === "auction_updated") {
				// Check if this update is for the current auction
				const updatedAuctionId = event.data.id || event.data.auction_id;
				if (updatedAuctionId === auctionId) {
					console.log("Auction updated, refreshing display...");
					// Auction updated (current_bid changed)
					const updatedAuction: Auction = event.data;
					setAuction(updatedAuction);
					setBidAmount((updatedAuction.current_bid + 1).toFixed(2));
					// Update bid status when auction updates
					if (user) {
						checkUserBidStatus(updatedAuction);
					}
				}
			}
		},
	});

	const checkUserBidStatus = async (auctionData: Auction) => {
		if (!user || !auctionId) return;

		// Don't check bid status for own auctions
		if (isOwnAuction) {
			setHasUserBid(false);
			setUserBidStatus(null);
			return;
		}

		try {
			const bids = await bidApi.getBidsForAuction(auctionId);
			
			// Find user's bids
			const userBids = bids.filter(bid => bid.bidder_id === user.id);
			
			if (userBids.length === 0) {
				// User hasn't bid yet
				setHasUserBid(false);
				setUserBidStatus(null);
				return;
			}
			
			// User has bid - check if they're winning
			setHasUserBid(true);
			
			// Find the highest bid overall
			const highestBid = Math.max(...bids.map(b => b.amount));
			
			// Find user's highest bid
			const userHighestBid = Math.max(...userBids.map(b => b.amount));
			
			// User is winning if their highest bid equals the auction's current_bid
			// and their bid is the highest overall
			if (userHighestBid === auctionData.current_bid && userHighestBid === highestBid) {
				setUserBidStatus("winning");
			} else {
				setUserBidStatus("losing");
			}
		} catch (error) {
			console.error("Error checking bid status:", error);
			setHasUserBid(false);
			setUserBidStatus(null);
		}
	};

	const loadAuction = useCallback(async () => {
		if (!auctionId) return;

		try {
			setLoading(true);
			console.log("Loading auction with ID:", auctionId);
			const auctionData = await auctionApi.getAuction(auctionId);
			console.log("Auction loaded:", auctionData);
			console.log("=== End Time Debug ===");
			console.log("End time string from API:", auctionData.end_time);
			console.log("End time type:", typeof auctionData.end_time);
			const parsedEndTime = new Date(auctionData.end_time);
			console.log("Parsed as Date object:", parsedEndTime);
			console.log("Parsed ISO string:", parsedEndTime.toISOString());
			console.log("Current time:", new Date().toISOString());
			console.log("Time difference (ms):", parsedEndTime.getTime() - Date.now());
			console.log("Time difference (minutes):", Math.round((parsedEndTime.getTime() - Date.now()) / (1000 * 60)));
			setAuction(auctionData);
			setBidAmount((auctionData.current_bid + 1).toFixed(2));
			
			// Check user's bid status
			if (user) {
				checkUserBidStatus(auctionData);
			}
		} catch (error) {
			console.error("Error loading auction:", error);
			console.error("Error details:", {
				message: error instanceof Error ? error.message : String(error),
				auctionId,
				errorType: error?.constructor?.name,
			});
			toast.error("Failed to load auction", {
				description: error instanceof Error ? error.message : "An error occurred",
			});
			// Don't redirect immediately - let user see the error
			setTimeout(() => router.push("/profile"), 3000);
		} finally {
			setLoading(false);
		}
	}, [auctionId, user, router]);

	useEffect(() => {
		if (!isAuthenticated) {
			if (!toastShownRef.current) {
				toastShownRef.current = true;
				toast.info("Sign in required", {
					description: "Please sign in to view auction details and place bids.",
				});
			}
			router.push("/sign-in");
			return;
		}

		if (auctionId) {
			loadAuction();
		}
	}, [auctionId, isAuthenticated, router, loadAuction]);

	// Subscribe to this auction's updates when connected
	useEffect(() => {
		if (isConnected && auctionId) {
			console.log(`Subscribing to auction ${auctionId}`);
			subscribeToAuction(auctionId);
			return () => {
				console.log(`Unsubscribing from auction ${auctionId}`);
				unsubscribeFromAuction(auctionId);
			};
		} else if (!isConnected && auctionId) {
			console.log("WebSocket not connected, will poll for updates");
		}
	}, [isConnected, auctionId, subscribeToAuction, unsubscribeFromAuction]);

	// Fallback: Poll for auction updates every 30 seconds if WebSocket is not connected
	// Only poll if WebSocket is definitely not connected - stop polling when WebSocket connects
	useEffect(() => {
		// Don't poll if WebSocket is connected - rely on real-time updates instead
		if (isConnected || !auctionId) {
			return;
		}
		
		let pollInterval: NodeJS.Timeout | null = null;
		
		// Wait 10 seconds before starting to poll to avoid immediate refresh after page load
		const timeoutId = setTimeout(() => {
			pollInterval = setInterval(() => {
				console.log("Polling for auction updates (WebSocket not connected)");
				loadAuction();
			}, 30000); // Poll every 30 seconds (less frequent)
		}, 10000); // Wait 10 seconds before starting to poll
		
		return () => {
			clearTimeout(timeoutId);
			if (pollInterval) {
				clearInterval(pollInterval);
			}
		};
	}, [isConnected, auctionId, loadAuction]);

	// Update bid status when auction current_bid changes (but not on every render)
	useEffect(() => {
		if (auction && user && hasUserBid && auction.current_bid !== undefined) {
			checkUserBidStatus(auction);
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [auction?.current_bid]); // Only depend on current_bid, not the whole auction object

	const handlePlaceBid = async () => {
		if (!auction || !bidAmount) {
			toast.error("Please enter a bid amount");
			return;
		}

		// Prevent owners from bidding on their own auctions
		if (isOwnAuction) {
			toast.error("You cannot bid on your own auction");
			return;
		}

		const bid = parseFloat(bidAmount);
		if (isNaN(bid) || bid <= auction.current_bid) {
			toast.error(`Bid must be higher than current bid of $${auction.current_bid.toFixed(2)}`);
			return;
		}

		try {
			setPlacingBid(true);
			await bidApi.placeBid(auction.id, { amount: bid });
			toast.success("Bid placed successfully!");
			
			// Immediately update the auction state optimistically
			if (auction) {
				setAuction({
					...auction,
					current_bid: bid,
				});
				setBidAmount((bid + 1).toFixed(2));
			}
			
			// Also reload from server to ensure we have the latest data
			await loadAuction();
			
			// Update bid status after placing bid
			if (auction) {
				await checkUserBidStatus({ ...auction, current_bid: bid });
			}
		} catch (error) {
			toast.error("Failed to place bid", {
				description: error instanceof Error ? error.message : "An error occurred",
			});
			// Reload auction on error to get correct state
			await loadAuction();
		} finally {
			setPlacingBid(false);
		}
	};

	const handleDeleteAuction = async () => {
		if (!auction || !auctionId) return;

		try {
			setDeleting(true);
			await auctionApi.deleteAuction(auctionId);
			toast.success("Auction deleted successfully", {
				description: "All bidders have been notified.",
			});
			// Redirect to profile page
			router.push("/profile");
		} catch (error) {
			toast.error("Failed to delete auction", {
				description: error instanceof Error ? error.message : "An error occurred",
			});
		} finally {
			setDeleting(false);
			setShowDeleteModal(false);
		}
	};

	if (loading) {
		return (
			<div className="min-h-screen bg-gray-900">
				<div className="container mx-auto py-10 text-center">
					<p className="text-white">Loading auction...</p>
				</div>
			</div>
		);
	}

	if (!auction) {
		return (
			<div className="min-h-screen bg-gray-900">
				<div className="container mx-auto py-10 text-center">
					<p className="text-white mb-4">Auction not found</p>
					<Button 
						onClick={() => router.push("/profile")} 
						className="mt-4 bg-gray-800 hover:bg-gray-700 text-white"
					>
						Back to Profile
					</Button>
				</div>
			</div>
		);
	}

	return (
		<div className="min-h-screen bg-gray-900">
			<div className="container mx-auto px-6 py-8 max-w-6xl">
				{/* Back Button */}
				<Button
					variant="ghost"
					onClick={() => router.back()}
					className="mb-6 text-white cursor-pointer hover:bg-gray-800"
				>
					<ArrowLeft className="h-4 w-4 mr-2" />
					Back
				</Button>

				{/* Seller Profile Section */}
				<div className="bg-gray-800 rounded-lg shadow-md p-6 mb-6">
					<div className="flex items-center justify-between">
						<div 
							className="flex items-center gap-4 cursor-pointer hover:opacity-80 transition-opacity"
							onClick={(e) => {
								e.stopPropagation();
								if (auction.seller_id) {
									router.push(`/user/${auction.seller_id}`);
								}
							}}
						>
							<div className="w-20 h-20 rounded-full bg-gray-700 flex items-center justify-center overflow-hidden border-2 border-gray-600 relative">
								{auction.seller?.profile_picture ? (
									auction.seller.profile_picture.startsWith('data:') ? (
										<img
											src={auction.seller.profile_picture}
											alt={auction.seller.name || "Seller"}
											className="w-full h-full object-cover"
										/>
									) : (
										<Image
											src={auction.seller.profile_picture}
											alt={auction.seller.name || "Seller"}
											fill
											className="object-cover"
											unoptimized={auction.seller.profile_picture.startsWith('http')}
										/>
									)
								) : (
									<UserIcon className="h-10 w-10 text-gray-400" />
								)}
							</div>
							<div className="flex flex-col gap-1">
								<h2 className="text-3xl font-bold text-white">
									{auction.seller?.name || "Unknown Seller"}
								</h2>
								{auction.seller && (
									<div className="flex items-center gap-2">
										<div className="flex items-center gap-1">
											{(() => {
												const rating = auction.seller?.rating || 0;
												return [1, 2, 3, 4, 5].map((star) => {
													const isFullyFilled = star <= Math.floor(rating);
													const isPartiallyFilled = star === Math.ceil(rating) && rating % 1 !== 0;
													const partialFill = isPartiallyFilled ? (rating % 1) * 100 : 0;
													
													return (
														<div key={star} className="relative inline-block">
															{/* Empty star background */}
															<Star className="h-5 w-5 fill-gray-600 text-gray-600" />
															{/* Filled star overlay */}
															{isFullyFilled ? (
																<Star className="h-5 w-5 fill-yellow-400 text-yellow-400 absolute top-0 left-0" />
															) : isPartiallyFilled ? (
																<div 
																	className="absolute top-0 left-0 overflow-hidden"
																	style={{ width: `${partialFill}%` }}
																>
																	<Star className="h-5 w-5 fill-yellow-400 text-yellow-400" />
																</div>
															) : null}
														</div>
													);
												});
											})()}
										</div>
										<span className="text-lg text-gray-300">
											{auction.seller.rating ? auction.seller.rating.toFixed(1) : "0.0"}
										</span>
									</div>
								)}
							</div>
						</div>
						{/* Action Buttons */}
						<div className="flex gap-2">
							{/* Contact Seller Button - Only show if not own auction */}
							{!isOwnAuction && auction.seller && (
								<Button
									onClick={() => setShowChatModal(true)}
									className="bg-blue-600 hover:bg-blue-700 cursor-pointer text-white"
								>
									<MessageCircle className="h-4 w-4 mr-2" />
									Contact Seller
								</Button>
							)}
							{/* Leave Review Button - Only show if user won the auction */}
							{hasUserWonAuction && auction.seller && (
								<Button
									onClick={() => setShowReviewModal(true)}
									className="bg-yellow-600 cursor-pointer hover:bg-yellow-700 text-white"
								>
									<Star className="h-4 w-4 mr-2" />
									Leave Review
								</Button>
							)}
							{/* Delete Auction Button - Show if own auction or admin */}
							{(isOwnAuction || isAdmin) && (
								<Button
									onClick={() => setShowDeleteModal(true)}
									disabled={deleting}
									className="bg-red-600 hover:bg-red-700 cursor-pointer text-white"
								>
									<Trash2 className="h-4 w-4 mr-2" />
									{isAdmin ? "Delete (Admin)" : "Delete Auction"}
								</Button>
							)}
						</div>
					</div>
				</div>

				{/* Main Content */}
				<div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
					{/* Left Column - Image with Title and Description Below */}
					<div className="space-y-6">
						{/* Image Section */}
						<div className="bg-gray-800 rounded-lg shadow-md overflow-hidden">
							<div className="w-full relative aspect-square">
								{auction.images && auction.images.length > 0 ? (
									auction.images[0].startsWith('data:') ? (
										<img
											src={auction.images[0]}
											alt={auction.title}
											className="w-full h-full object-cover"
										/>
									) : (
										<Image
											src={auction.images[0]}
											alt={auction.title}
											fill
											className="object-cover"
											priority
											unoptimized={auction.images[0].startsWith('http')}
										/>
									)
								) : (
									<div className="w-full h-full bg-gray-700 flex items-center justify-center">
										<UserIcon className="h-24 w-24 text-gray-500" />
									</div>
								)}
							</div>
						</div>

						{/* Title and Description Card */}
						<div className="bg-gray-800 rounded-lg shadow-md p-6">
							<h1 className="text-3xl font-bold mb-3 text-white">{auction.title}</h1>
							{auction.description && (
								<p className="text-gray-300 text-lg">{auction.description}</p>
							)}
						</div>
					</div>

					{/* Right Column - All Details */}
					<div className="space-y-6">

						{/* Current Bid and Place Bid */}
						<div className="bg-gray-800 rounded-lg shadow-md p-6">
							<div className="mb-4">
								<p className="text-sm text-gray-400 mb-1">Current Bid</p>
								<p className="text-2xl font-bold text-white">
									<CountUp value={auction.current_bid} prefix="$" decimals={2} />
								</p>
								{/* Bid Status - Only show if user has bid and it's not their own auction */}
								{!isOwnAuction && hasUserBid && userBidStatus && (
									<div className={`mt-3 px-3 py-2 rounded-lg text-sm font-semibold ${
										userBidStatus === "winning" 
											? "bg-green-900/50 text-green-300 border border-green-700"
											: "bg-red-900/50 text-red-300 border border-red-700"
									}`}>
										{userBidStatus === "winning" ? (
											<span>✓ You are currently winning this auction</span>
										) : (
											<span>⚠ You are currently losing this auction</span>
										)}
									</div>
								)}
								{/* Owner message */}
								{isOwnAuction && (
									<div className="mt-3 px-3 py-2 rounded-lg text-sm font-semibold bg-blue-900/50 text-blue-300 border border-blue-700">
										<span>This is your auction. You cannot bid on your own listing.</span>
									</div>
								)}
							</div>
							{/* Bid Input Section - Only show if not own auction */}
							{!isOwnAuction && (
								<div className="space-y-2">
									<Input
										id="bid-amount"
										type="number"
										value={bidAmount}
										onChange={(e) => setBidAmount(e.target.value)}
										placeholder="Enter bid amount"
										className="bg-gray-700 text-white border-gray-600 placeholder:text-gray-400"
										step="0.01"
										min={auction.current_bid + 0.01}
									/>
									<Button
										onClick={handlePlaceBid}
										disabled={placingBid}
										className="w-full bg-gray-700 hover:bg-gray-600 cursor-pointer text-white"
									>
										{placingBid ? "Placing..." : "Place Bid"}
									</Button>
								</div>
							)}
						</div>

						{/* Time Remaining */}
						<div className="bg-gray-800 rounded-lg shadow-md p-6">
							{auction.end_time ? (
								<CountdownTimer endTime={auction.end_time} />
							) : (
								<div className="flex items-center gap-2 text-lg text-white">
									<Clock className="h-5 w-5 text-gray-400" />
									<span>End time not available</span>
								</div>
							)}
						</div>

						{/* Location Card */}
						<div className="bg-gray-800 rounded-lg shadow-md p-6 border-2 border-gray-700">
							<p className="text-sm text-gray-400 mb-2 uppercase tracking-wide font-semibold">Location</p>
							<p className="text-xl font-bold text-white">{auction.location || "No location provided"}</p>
						</div>

						{/* Reserve Price Card */}
						<div className="bg-gray-800 rounded-lg shadow-md p-6 border-2 border-yellow-500/30">
							<p className="text-sm text-yellow-400 mb-2 uppercase tracking-wide font-semibold">Reserve Price</p>
							{auction.reserve_price ? (
								<>
									<p className="text-2xl font-bold text-yellow-400">${auction.reserve_price.toFixed(2)}</p>
									<p className="text-xs text-gray-400 mt-2">Minimum bid required to win</p>
								</>
							) : (
								<p className="text-xl font-bold text-yellow-400">No reserve price provided</p>
							)}
						</div>

						{/* Additional Info */}
						<div className="bg-gray-800 rounded-lg shadow-md p-6">
							<div className="space-y-2 text-sm text-gray-300">
								{auction.category && (
									<p>
										<strong className="text-gray-400">Category:</strong> {auction.category.name}
									</p>
								)}
								<p>
									<strong className="text-gray-400">Starting Bid:</strong> <span className="text-white">${auction.starting_bid.toFixed(2)}</span>
								</p>
							</div>
						</div>
					</div>
				</div>
			</div>

			{/* Chat Modal */}
			{auction.seller && (
				<ChatModal
					isOpen={showChatModal}
					onClose={() => setShowChatModal(false)}
					otherUserId={auction.seller_id}
					otherUserName={auction.seller.name || "Seller"}
					auctionTitle={auction.title}
				/>
			)}

			{/* Review Modal */}
			{auction.seller && (
				<ReviewModal
					isOpen={showReviewModal}
					onClose={() => setShowReviewModal(false)}
					sellerId={auction.seller_id}
					sellerName={auction.seller.name || "Seller"}
					onReviewSubmitted={() => {
						// Reload auction to get updated seller rating
						loadAuction();
					}}
				/>
			)}
			{/* Delete Confirmation Modal */}
			<DeleteConfirmationModal
				isOpen={showDeleteModal}
				onClose={() => setShowDeleteModal(false)}
				onConfirm={handleDeleteAuction}
				title={auction.title}
				message="Are you sure you want to delete this auction? This will cancel the auction and notify all bidders."
				isDeleting={deleting}
			/>
		</div>
	);
}

