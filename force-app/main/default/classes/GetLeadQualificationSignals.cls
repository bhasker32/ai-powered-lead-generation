public with sharing class GetLeadQualificationSignals {
    public class Request {
        @InvocableVariable(required=true label='Lead Record ID' description='The exact Salesforce Lead ID supplied by the salesperson.')
        public String leadId;
    }

    public class Result {
        @InvocableVariable(label='Lead Available' description='True if the unconverted lead and its qualification fields are accessible.')
        public Boolean leadFound = false;
        @InvocableVariable(label='Qualification Score' description='The saved score from 0 to 100. This is a qualification index, not a probability.')
        public Decimal qualificationScore;
        @InvocableVariable(label='Qualification Priority' description='The saved qualification band: Hot, Warm, or Cold.')
        public String qualificationPriority;
        @InvocableVariable(label='Intake Topic' description='Business-need category inferred by website intake, if available.')
        public String intakeTopic;
        @InvocableVariable(label='Website Visits' description='The count of recorded visits, if known.')
        public Decimal webVisits;
        @InvocableVariable(label='Visited Pricing Page' description='Whether a pricing page visit was recorded.')
        public Boolean visitedPricing;
        @InvocableVariable(label='Demo Requested' description='Whether the prospect explicitly requested a demo.')
        public Boolean requestedDemo;
        @InvocableVariable(label='Target Segment Match' description='Whether the prospect was confirmed to match the target segment.')
        public Boolean targetSegmentMatch;
        @InvocableVariable(label='Purchase Timeline Days' description='Days until the expected purchase, if known.')
        public Decimal purchaseTimelineDays;
        @InvocableVariable(label='Follow-up Eligible' description='Whether inquiry follow-up consent is recorded and the lead has not opted out of email or requested no calls.')
        public Boolean eligibleForFollowUp;
    }

    @InvocableMethod(label='Get Lead Qualification Signals' description='Read one unconverted lead by Salesforce record ID using the running user permissions.')
    public static List<Result> getSignals(List<Request> requests) {
        List<Result> results = new List<Result>();
        if (requests == null || requests.isEmpty()) {
            return results;
        }

        List<Id> requestedIds = new List<Id>();
        Set<Id> uniqueIds = new Set<Id>();
        for (Request request : requests) {
            Id leadId = parseLeadId(request == null ? null : request.leadId);
            requestedIds.add(leadId);
            if (leadId != null) {
                uniqueIds.add(leadId);
            }
            results.add(new Result());
        }
        if (uniqueIds.isEmpty()) {
            return results;
        }

        Map<Id, Lead> readableLeads;
        try {
            readableLeads = new Map<Id, Lead>([
                SELECT Id, Qualification_Score__c, Qualification_Priority__c, Intake_AI_Topic__c, Web_Visits__c,
                       Pricing_Page_Visit__c, Demo_Requested__c, Target_Segment__c,
                       Purchase_Timeline_Days__c, Follow_Up_Consent__c, HasOptedOutOfEmail, DoNotCall
                FROM Lead
                WHERE Id IN :uniqueIds AND IsConverted = false
                WITH USER_MODE
            ]);
        } catch (QueryException accessError) {
            return results;
        }

        for (Integer i = 0; i < requestedIds.size(); i++) {
            Lead leadRecord = readableLeads.get(requestedIds[i]);
            if (leadRecord == null) {
                continue;
            }

            Result result = results[i];
            result.leadFound = true;
            result.qualificationScore = leadRecord.Qualification_Score__c;
            result.qualificationPriority = leadRecord.Qualification_Priority__c;
            result.intakeTopic = leadRecord.Intake_AI_Topic__c;
            result.webVisits = leadRecord.Web_Visits__c;
            result.visitedPricing = leadRecord.Pricing_Page_Visit__c;
            result.requestedDemo = leadRecord.Demo_Requested__c;
            result.targetSegmentMatch = leadRecord.Target_Segment__c;
            result.purchaseTimelineDays = leadRecord.Purchase_Timeline_Days__c;
            result.eligibleForFollowUp = leadRecord.Follow_Up_Consent__c
                && !leadRecord.HasOptedOutOfEmail && !leadRecord.DoNotCall;
        }
        return results;
    }

    private static Id parseLeadId(String input) {
        if (String.isBlank(input)) {
            return null;
        }
        try {
            Id recordId = Id.valueOf(input.trim());
            return recordId.getSObjectType() == Lead.SObjectType ? recordId : null;
        } catch (Exception invalidId) {
            return null;
        }
    }
}
