"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { authApi, auctionApi, ratingApi, Auction, Rating } from "@/lib/api";
import DeleteConfirmationModal from "@/components/DeleteConfirmationModal";
import { useAuth } from "@/contexts/AuthContext";
import { User as UserIcon, Star, ArrowLeft, Image as ImageIcon, Clock, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { CountUp } from "@/components/CountUp";
import Link from "next/link";

interface UserProfile {
	id: number;
	name: string;
	email: string;
	rating: number;
	profile_picture: string | null;
	created_at: string;
}

export default function UserProfilePage() {
	const params = useParams();
	const router = useRouter();
	const { user: currentUser } = useAuth();
	const userId = params?.id ? parseInt(params.id as string) : null;

	const [user, setUser] = useState<UserProfile | null>(null);
	const [auctions, setAuctions] = useState<Auction[]>([]);
	const [userRatings, setUserRatings] = useState<Rating[]>([]);
	const [loading, setLoading] = useState(true);
	const [loadingRatings, setLoadingRatings] = useState(true);
	const [deleting, setDeleting] = useState(false);
	const [showDeleteModal, setShowDeleteModal] = useState(false);
	const [deletingRatingId, setDeletingRatingId] = useState<number | null>(null);
	const isAdmin = currentUser?.role === "admin";

	useEffect(() => {
		if (userId) {
			loadUserProfile();
			loadUserAuctions();
			loadUserRatings();
		}
	}, [userId]);

	const loadUserProfile = async () => {
		if (!userId) return;

		try {
			setLoading(true);
			const userData = await authApi.getUserById(userId);
			setUser(userData);
		} catch (error) {
			console.error("Error loading user profile:", error);
			router.push("/");
		} finally {
			setLoading(false);
		}
	};

	const loadUserAuctions = async () => {
		if (!userId) return;

		try {
			const auctionsData = await auctionApi.getAuctionsByUser(userId);
			// Filter out expired auctions
			const now = new Date().getTime();
			const activeAuctions = auctionsData.filter((auction) => {
				if (!auction.end_time) return false;
				const endTime = new Date(auction.end_time).getTime();
				return endTime > now;
			});
			setAuctions(activeAuctions);
		} catch (error) {
			console.error("Error loading user auctions:", error);
			setAuctions([]);
		}
	};

	const loadUserRatings = async () => {
		if (!userId) return;

		try {
			setLoadingRatings(true);
			const ratings = await ratingApi.getRatingsForUser(userId);
			setUserRatings(ratings || []);
		} catch (error) {
			console.error("Error loading user ratings:", error);
			// Silently handle 404 or "not found" errors - just show empty list
			// This is expected if the user has no ratings yet
			if (error instanceof Error) {
				const errorMsg = error.message.toLowerCase();
				if (errorMsg.includes("404") || errorMsg.includes("not found")) {
					// User has no ratings yet, which is fine
					setUserRatings([]);
				} else {
					// Other errors - log but still show empty list
					console.warn("Unexpected error loading ratings:", error);
					setUserRatings([]);
				}
			} else {
				setUserRatings([]);
			}
		} finally {
			setLoadingRatings(false);
		}
	};

	const handleAuctionClick = (auctionId: number) => {
		router.push(`/auction/${auctionId}`);
	};

	const handleDeleteUser = async () => {
		if (!userId || !user) return;

		try {
			setDeleting(true);
			await authApi.deleteUser(userId);
			toast.success("User deleted successfully");
			router.push("/");
		} catch (error) {
			console.error("Error deleting user:", error);
			toast.error("Failed to delete user", {
				description: error instanceof Error ? error.message : "An error occurred",
			});
		} finally {
			setDeleting(false);
			setShowDeleteModal(false);
		}
	};

	const handleDeleteRating = async (ratingId: number) => {
		try {
			setDeletingRatingId(ratingId);
			await ratingApi.deleteRating(ratingId);
			toast.success("Review deleted successfully");
			loadUserRatings();
		} catch (error) {
			console.error("Error deleting review:", error);
			toast.error("Failed to delete review", {
				description: error instanceof Error ? error.message : "An error occurred",
			});
		} finally {
			setDeletingRatingId(null);
		}
	};

	if (loading) {
		return (
			<div className="min-h-screen bg-gray-900">
				<div className="container mx-auto py-10 text-center">
					<p className="text-white">Loading...</p>
				</div>
			</div>
		);
	}

	if (!user) {
		return (
			<div className="min-h-screen bg-gray-900">
				<div className="container mx-auto py-10 text-center">
					<p className="text-white">User not found</p>
					<Button onClick={() => router.push("/")} className="mt-4">
						Go Home
					</Button>
				</div>
			</div>
		);
	}

	const isOwnProfile = currentUser && currentUser.id === user.id;

	return (
		<div className="min-h-screen bg-gray-900">
			<div className="container mx-auto px-6 py-8">
				{/* Back Button */}
				<Button
					variant="ghost"
					onClick={() => router.back()}
					className="mb-6 text-white cursor-pointer hover:bg-gray-800"
				>
					<ArrowLeft className="h-4 w-4 mr-2" />
					Back
				</Button>

				{/* Profile Header */}
				<div className="bg-gray-800 rounded-lg shadow-md p-8 mb-6">
					<div className="flex items-start gap-6">
						{/* Profile Picture */}
						<div className="w-32 h-32 rounded-full bg-gray-700 flex items-center justify-center overflow-hidden border-4 border-gray-600 flex-shrink-0">
							{user.profile_picture ? (
								<img
									src={user.profile_picture}
									alt={user.name}
									className="w-full h-full object-cover"
								/>
							) : (
								<UserIcon className="h-16 w-16 text-gray-400" />
							)}
						</div>

						{/* User Info */}
						<div className="flex-1">
							<div className="flex items-center justify-between mb-4">
								<div>
									<h1 className="text-4xl font-bold text-white mb-2">{user.name}</h1>
									{user.rating !== undefined && (
										<div className="flex items-center gap-2">
											<div className="flex items-center gap-1">
												{[1, 2, 3, 4, 5].map((star) => {
													const isFilled = star <= Math.round(user.rating || 0);
													return (
														<Star
															key={star}
															className={`h-6 w-6 ${
																isFilled
																	? "fill-yellow-400 text-yellow-400"
																	: "fill-gray-600 text-gray-600"
															}`}
														/>
													);
												})}
											</div>
											<span className="text-xl text-gray-300">
												{user.rating ? user.rating.toFixed(1) : "0.0"}
											</span>
										</div>
									)}
								</div>
								<div className="flex gap-2">
									{isOwnProfile && (
										<Link href="/profile">
											<Button className="bg-blue-600 hover:bg-blue-700">
												Edit Profile
											</Button>
										</Link>
									)}
									{isAdmin && !isOwnProfile && (
										<Button
											onClick={() => setShowDeleteModal(true)}
											disabled={deleting}
											className="bg-red-600 hover:bg-red-700"
										>
											<Trash2 className="h-4 w-4 mr-2" />
											Delete User
										</Button>
									)}
								</div>
							</div>
							<p className="text-gray-400 text-sm">
								Member since {new Date(user.created_at).toLocaleDateString()}
							</p>
						</div>
					</div>
				</div>

				{/* User's Listings */}
				<div className="mb-6">
					<h2 className="text-2xl font-bold text-white mb-4">
						{isOwnProfile ? "Your Listings" : `${user.name}'s Listings`}
						{auctions.length > 0 && (
							<span className="text-lg font-normal text-gray-400 ml-2">
								({auctions.length} {auctions.length === 1 ? "listing" : "listings"})
							</span>
						)}
					</h2>

					{auctions.length === 0 ? (
						<div className="bg-gray-800 rounded-lg shadow-md p-8 text-center">
							<p className="text-gray-400 text-lg">
								{isOwnProfile ? "You haven't posted any auctions yet." : "This user hasn't posted any auctions yet."}
							</p>
						</div>
					) : (
						<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
							{auctions.map((auction) => {
								const endTime = new Date(auction.end_time);
								const now = new Date();
								const timeLeft = endTime.getTime() - now.getTime();
								const hoursLeft = Math.floor(timeLeft / (1000 * 60 * 60));
								const minutesLeft = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60));

								return (
									<div
										key={auction.id}
										onClick={() => handleAuctionClick(auction.id)}
										className="bg-gray-800 rounded-lg shadow-md overflow-hidden cursor-pointer hover:shadow-lg transition-shadow"
									>
										{/* Auction Image */}
										<div className="w-full h-48 bg-gray-700 overflow-hidden">
											{auction.images && auction.images.length > 0 ? (
												<img
													src={auction.images[0]}
													alt={auction.title}
													className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
												/>
											) : (
												<div className="w-full h-full flex items-center justify-center text-gray-500">
													<ImageIcon className="h-12 w-12" />
												</div>
											)}
										</div>

										{/* Auction Info */}
										<div className="p-4">
											<h3 className="text-lg font-semibold text-white mb-2 line-clamp-2">
												{auction.title}
											</h3>
											<div className="flex items-center justify-between mb-2">
												<span className="text-sm text-gray-400">Current Bid:</span>
												<span className="text-lg font-bold text-white">
													<CountUp value={auction.current_bid} prefix="$" decimals={2} />
												</span>
											</div>
											<div className="flex items-center gap-2 text-sm text-gray-400">
												<Clock className="h-4 w-4" />
												{timeLeft > 0 ? (
													<span>
														{hoursLeft > 0 ? `${hoursLeft}h ` : ""}
														{minutesLeft}m left
													</span>
												) : (
													<span className="text-red-400">Ended</span>
												)}
											</div>
										</div>
									</div>
								);
							})}
						</div>
					)}
				</div>

				{/* Reviews Section */}
				<div className="mb-6">
					<h2 className="text-2xl font-bold text-white mb-4">
						{isOwnProfile ? "Your Reviews" : `${user.name}'s Reviews`}
						{!loadingRatings && userRatings.length > 0 && (
							<span className="text-lg font-normal text-gray-400 ml-2">
								({userRatings.length} {userRatings.length === 1 ? "review" : "reviews"})
							</span>
						)}
					</h2>

					<div className="bg-gray-800 rounded-lg shadow-md p-6">
						{loadingRatings ? (
							<div className="text-center py-8 text-gray-400">Loading reviews...</div>
						) : userRatings.length === 0 ? (
							<div className="text-center py-8 text-gray-400">
								No reviews yet
							</div>
						) : (
							<div className="space-y-4">
								{userRatings.map((rating) => (
									<div
										key={rating.id}
										className="bg-gray-700 rounded-lg shadow-md p-6 border border-gray-600"
									>
										<div className="flex items-start justify-between mb-3">
											<div className="flex items-center gap-3">
												<div className="flex items-center gap-1">
													{[1, 2, 3, 4, 5].map((star) => {
														const isFilled = star <= rating.rating;
														return (
															<Star
																key={star}
																className={`h-5 w-5 ${
																	isFilled
																		? "fill-yellow-400 text-yellow-400"
																		: "fill-gray-600 text-gray-600"
																}`}
															/>
														);
													})}
												</div>
												<span className="text-lg font-semibold text-white">
													{rating.rating} {rating.rating === 1 ? "star" : "stars"}
												</span>
											</div>
											<div className="flex items-center gap-2">
												<div className="text-sm text-gray-400">
													{rating.rater?.name || "Anonymous"}
												</div>
												{isAdmin && (
													<Button
														variant="ghost"
														size="sm"
														onClick={() => handleDeleteRating(rating.id)}
														disabled={deletingRatingId === rating.id}
														className="h-8 w-8 p-0 text-red-400 hover:text-red-300 hover:bg-red-900/20"
													>
														<Trash2 className="h-4 w-4" />
													</Button>
												)}
											</div>
										</div>
										{rating.comment && (
											<p className="text-gray-300 mt-2">{rating.comment}</p>
										)}
										<div className="text-xs text-gray-500 mt-3">
											{new Date(rating.created_at).toLocaleDateString("en-US", {
												year: "numeric",
												month: "long",
												day: "numeric",
											})}
										</div>
									</div>
								))}
							</div>
						)}
					</div>
				</div>
			</div>

			{/* Delete User Confirmation Modal */}
			{showDeleteModal && (
				<DeleteConfirmationModal
					isOpen={showDeleteModal}
					onClose={() => setShowDeleteModal(false)}
					onConfirm={handleDeleteUser}
					title={user?.name || "User"}
					message={`Are you sure you want to delete ${user?.name || "this user"}? This action cannot be undone.`}
					isDeleting={deleting}
				/>
			)}
		</div>
	);
}

