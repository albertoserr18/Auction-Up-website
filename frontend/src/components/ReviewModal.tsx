"use client";

import { useState } from "react";
import { X, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ratingApi, RatingCreate } from "@/lib/api";
import { toast } from "sonner";

interface ReviewModalProps {
	isOpen: boolean;
	onClose: () => void;
	sellerId: number;
	sellerName: string;
	onReviewSubmitted?: () => void;
}

export default function ReviewModal({
	isOpen,
	onClose,
	sellerId,
	sellerName,
	onReviewSubmitted,
}: ReviewModalProps) {
	const [rating, setRating] = useState<number>(0);
	const [hoveredRating, setHoveredRating] = useState<number>(0);
	const [comment, setComment] = useState("");
	const [submitting, setSubmitting] = useState(false);

	const handleStarClick = (value: number) => {
		setRating(value);
	};

	const handleStarHover = (value: number) => {
		setHoveredRating(value);
	};

	const handleStarLeave = () => {
		setHoveredRating(0);
	};

	const handleSubmit = async () => {
		if (rating === 0) {
			toast.error("Please select a rating");
			return;
		}

		try {
			setSubmitting(true);
			const ratingData: RatingCreate = {
				rated_user_id: sellerId,
				rating: rating,
				comment: comment.trim() || null,
			};

			await ratingApi.createRating(ratingData);
			toast.success("Review submitted successfully!");
			
			// Reset form
			setRating(0);
			setComment("");
			setHoveredRating(0);
			
			// Call callback if provided
			if (onReviewSubmitted) {
				onReviewSubmitted();
			}
			
			onClose();
		} catch (error) {
			console.error("Error submitting review:", error);
			const errorMessage = error instanceof Error ? error.message : "An unknown error occurred";
			toast.error("Failed to submit review", {
				description: errorMessage,
			});
		} finally {
			setSubmitting(false);
		}
	};

	const handleClose = () => {
		// Reset form when closing
		setRating(0);
		setComment("");
		setHoveredRating(0);
		onClose();
	};

	if (!isOpen) return null;

	return (
		<div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
			<div className="bg-gray-900 rounded-lg shadow-2xl w-full max-w-md border border-gray-700">
				{/* Header */}
				<div className="flex items-center justify-between p-4 border-b border-gray-700 bg-gray-800 rounded-t-lg">
					<h2 className="text-lg font-semibold text-white">Leave a Review</h2>
					<Button
						variant="ghost"
						size="icon"
						onClick={handleClose}
						className="text-white cursor-pointer hover:bg-gray-700"
					>
						<X className="h-5 w-5" />
					</Button>
				</div>

				{/* Content */}
				<div className="p-6 space-y-6">
					{/* Seller Info */}
					<div>
						<p className="text-sm text-gray-400 mb-1">Reviewing</p>
						<p className="text-lg font-semibold text-white">{sellerName}</p>
					</div>

					{/* Star Rating */}
					<div>
						<p className="text-sm text-gray-400 mb-3">Rating</p>
						<div className="flex items-center gap-2">
							{[1, 2, 3, 4, 5].map((star) => {
								const displayRating = hoveredRating || rating;
								const isFilled = star <= displayRating;
								return (
									<button
										key={star}
										type="button"
										onClick={() => handleStarClick(star)}
										onMouseEnter={() => handleStarHover(star)}
										onMouseLeave={handleStarLeave}
										className="focus:outline-none cursor-pointer transition-transform hover:scale-110"
										disabled={submitting}
									>
										<Star
											className={`h-8 w-8 transition-colors ${
												isFilled
													? "fill-yellow-400 text-yellow-400"
													: "fill-gray-600 text-gray-600"
											}`}
										/>
									</button>
								);
							})}
							{rating > 0 && (
								<span className="ml-2 text-gray-300 text-sm">
									{rating} {rating === 1 ? "star" : "stars"}
								</span>
							)}
						</div>
					</div>

					{/* Comment */}
					<div>
						<label htmlFor="comment" className="text-sm text-gray-400 mb-2 block">
							Comment (Optional)
						</label>
						<Textarea
							id="comment"
							value={comment}
							onChange={(e) => setComment(e.target.value)}
							placeholder="Share your experience with this seller..."
							className="bg-gray-800 border-gray-600 text-white placeholder:text-gray-500 min-h-[100px]"
							disabled={submitting}
						/>
					</div>

					{/* Actions */}
					<div className="flex gap-3 pt-2">
						<Button
							variant="outline"
							onClick={handleClose}
							disabled={submitting}
							className="flex-1 border-gray-600 text-gray-300 cursor-pointer hover:bg-gray-800"
						>
							Cancel
						</Button>
						<Button
							onClick={handleSubmit}
							disabled={submitting || rating === 0}
							className="flex-1 bg-blue-600 hover:bg-blue-700 cursor-pointer text-white disabled:opacity-50"
						>
							{submitting ? "Submitting..." : "Submit Review"}
						</Button>
					</div>
				</div>
			</div>
		</div>
	);
}

