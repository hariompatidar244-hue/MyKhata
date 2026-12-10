const SavingsGoal = require('../models/SavingsGoal');
const { LOCATIONS } = require('../utils/constants');
const { toPaise, toRupees, formatINR } = require('../utils/money');
const { parseDateInput } = require('../utils/dateRange');
const { createNotification } = require('../utils/notificationHelper');

const getGoals = async (req, res, next) => {
  try {
    const goals = await SavingsGoal.find({ user: req.user._id }).sort({
      status: 1,
      createdAt: -1,
    });

    let totalTargetPaise = 0;
    let totalSavedPaise = 0;
    let activeCount = 0;
    let completedCount = 0;

    for (const g of goals) {
      totalTargetPaise += g.targetAmountPaise;
      totalSavedPaise += g.currentAmountPaise;
      if (g.status === 'completed') completedCount += 1;
      else activeCount += 1;
    }

    res.json({
      success: true,
      goals,
      summary: {
        totalTarget: toRupees(totalTargetPaise),
        totalSaved: toRupees(totalSavedPaise),
        totalRemaining: toRupees(Math.max(0, totalTargetPaise - totalSavedPaise)),
        activeCount,
        completedCount,
        totalGoals: goals.length,
      },
    });
  } catch (err) {
    next(err);
  }
};

const createGoal = async (req, res, next) => {
  try {
    const {
      name,
      targetAmount,
      currentAmount,
      targetDate,
      location,
      notes,
    } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Goal name is required.',
      });
    }

    let targetAmountPaise;
    let currentAmountPaise = 0;
    try {
      targetAmountPaise = toPaise(targetAmount);
      if (currentAmount !== undefined && currentAmount !== '' && currentAmount !== null) {
        currentAmountPaise = toPaise(currentAmount, { allowZero: true });
      }
    } catch (e) {
      return res.status(400).json({ success: false, message: e.message });
    }

    const parsedDate = targetDate ? parseDateInput(targetDate) : null;
    if (targetDate && !parsedDate) {
      return res.status(400).json({
        success: false,
        message: 'Invalid target date.',
      });
    }

    const goalLocation = LOCATIONS.includes(location)
      ? location
      : req.user.defaultLocation || 'Indore';

    const contributions =
      currentAmountPaise > 0
        ? [
            {
              amountPaise: currentAmountPaise,
              date: new Date(),
              sourceLocation: goalLocation,
              note: 'Initial savings balance',
            },
          ]
        : [];

    const goal = await SavingsGoal.create({
      user: req.user._id,
      name: String(name).trim(),
      targetAmountPaise,
      currentAmountPaise,
      targetDate: parsedDate,
      location: goalLocation,
      notes: notes ? String(notes).trim() : '',
      contributions,
    });

    if (goal.status === 'completed') {
      await createNotification({
        userId: req.user._id,
        type: 'goal_achieved',
        title: `Savings Goal Achieved: ${goal.name}`,
        message: `Congratulations! You reached your ${formatINR(goal.targetAmountPaise)} goal for ${goal.name}.`,
        severity: 'success',
        dedupeKey: `goal_achieved:${goal._id}`,
        meta: { goalId: goal._id },
      });
    }

    res.status(201).json({
      success: true,
      message: 'Savings goal created successfully.',
      goal,
    });
  } catch (err) {
    next(err);
  }
};

const updateGoal = async (req, res, next) => {
  try {
    const goal = await SavingsGoal.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!goal) {
      return res.status(404).json({
        success: false,
        message: 'Savings goal not found.',
      });
    }

    const wasCompleted = goal.status === 'completed';
    const { name, targetAmount, targetDate, location, notes } = req.body;

    if (name !== undefined) {
      if (!String(name).trim()) {
        return res.status(400).json({ success: false, message: 'Goal name cannot be empty.' });
      }
      goal.name = String(name).trim();
    }

    if (targetAmount !== undefined) {
      try {
        goal.targetAmountPaise = toPaise(targetAmount);
      } catch (e) {
        return res.status(400).json({ success: false, message: e.message });
      }
    }

    if (targetDate !== undefined) {
      if (targetDate === null || targetDate === '') {
        goal.targetDate = null;
      } else {
        const parsedDate = parseDateInput(targetDate);
        if (!parsedDate) {
          return res.status(400).json({ success: false, message: 'Invalid target date.' });
        }
        goal.targetDate = parsedDate;
      }
    }

    if (location !== undefined && LOCATIONS.includes(location)) {
      goal.location = location;
    }

    if (notes !== undefined) {
      goal.notes = String(notes).trim();
    }

    await goal.save();

    if (!wasCompleted && goal.status === 'completed') {
      await createNotification({
        userId: req.user._id,
        type: 'goal_achieved',
        title: `Savings Goal Achieved: ${goal.name}`,
        message: `Congratulations! You reached your ${formatINR(goal.targetAmountPaise)} goal for ${goal.name}.`,
        severity: 'success',
        dedupeKey: `goal_achieved:${goal._id}`,
        meta: { goalId: goal._id },
      });
    }

    res.json({
      success: true,
      message: 'Savings goal updated successfully.',
      goal,
    });
  } catch (err) {
    next(err);
  }
};

const addContribution = async (req, res, next) => {
  try {
    const goal = await SavingsGoal.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!goal) {
      return res.status(404).json({
        success: false,
        message: 'Savings goal not found.',
      });
    }

    let amountPaise;
    try {
      amountPaise = toPaise(req.body.amount);
    } catch (e) {
      return res.status(400).json({ success: false, message: e.message });
    }

    const parsedDate = req.body.date ? parseDateInput(req.body.date) : new Date();
    if (!parsedDate) {
      return res.status(400).json({ success: false, message: 'Invalid date.' });
    }

    const sourceLocation = LOCATIONS.includes(req.body.sourceLocation)
      ? req.body.sourceLocation
      : goal.location;

    const wasCompleted = goal.status === 'completed';

    goal.currentAmountPaise += amountPaise;
    goal.contributions.unshift({
      amountPaise,
      date: parsedDate,
      sourceLocation,
      note: req.body.note ? String(req.body.note).trim() : '',
    });

    await goal.save();

    let goalAchievedNotification = null;
    if (!wasCompleted && goal.status === 'completed') {
      goalAchievedNotification = await createNotification({
        userId: req.user._id,
        type: 'goal_achieved',
        title: `Savings Goal Achieved: ${goal.name}`,
        message: `Congratulations! You reached your ${formatINR(goal.targetAmountPaise)} goal for ${goal.name}.`,
        severity: 'success',
        dedupeKey: `goal_achieved:${goal._id}`,
        meta: { goalId: goal._id },
      });
    }

    res.json({
      success: true,
      message: `${formatINR(amountPaise)} added to "${goal.name}".`,
      goal,
      goalAchieved: Boolean(goalAchievedNotification),
    });
  } catch (err) {
    next(err);
  }
};

const deleteGoal = async (req, res, next) => {
  try {
    const goal = await SavingsGoal.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!goal) {
      return res.status(404).json({
        success: false,
        message: 'Savings goal not found.',
      });
    }

    res.json({
      success: true,
      message: 'Savings goal deleted successfully.',
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getGoals,
  createGoal,
  updateGoal,
  addContribution,
  deleteGoal,
};
