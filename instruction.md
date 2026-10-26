Can someone take a look at FitClass? I run the booking system for our studio's class schedule, and instructors have started complaining that the numbers don't add up.

We had a spin class with exactly 10 spots, 9 people already booked, and the 10th person got rejected when they tried to book. The system told them the class was full, but it clearly wasn't full yet, it had one spot left. That last spot should be bookable just like any other one, not blocked as if the class were already over capacity.

The money side has its own problems. A class charging $19.99 per person showed up as $19.98 in the revenue total after a single booking, a cent short of what it should be. Separately, I had a member cancel her spot in a $100 class, and even after the cancellation went through, that $100 was still sitting in the revenue number at the top of the page. Canceled bookings shouldn't count toward revenue at all once they're canceled.

When someone cancels their spot, their name disappears from the attendee list right away, but the "Spots Available" count next to it stays frozen at the old number until I manually refresh the page. It should update the moment the cancellation happens, not wait for a reload.

Deleting an old class from the schedule doesn't do anything no matter how many times I click the button, when clicking it should actually remove the class from the list. And my trackpad has been double-clicking on its own for a few days now, which is how I found out that clicking "Book Class" once can sometimes register the same member twice for the same class instead of just once.

Once a class fills up with enough people, the attendee names run straight off the right edge of the card and get cut off entirely, instead of wrapping down onto a second line the way the rest of the layout does.

<img src="/app/problem_assets/broken.png" alt="attendee names running off the right edge of the card and getting cut off" width="900" />

<img src="/app/problem_assets/target.png" alt="attendee names correctly wrapping onto a second line inside the card" width="900" />
